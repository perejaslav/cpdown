(async () => {
  var requestId = window.__cpdownRequestId || ('legacy-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  // A repeated injection while this tab is already extracting is a no-op.
  if (window.__cpdownTranscriptRunning) return;
  window.__cpdownTranscriptRunning = true;
  window.__cpdownActiveTranscriptRequestId = requestId;

  var expectedVideoId = videoIdFromUrl(location.href);
  var SEGMENTS = 'ytd-transcript-segment-renderer, transcript-segment-view-model';

  // Step log, sent back to the background service worker console as "[cpdown] transcript steps".
  var startedAt = Date.now();
  var debug = [];
  function log(msg) {
    debug.push('+' + (Date.now() - startedAt) + 'ms ' + msg);
  }
  function send(payload) {
    payload.requestId = requestId;
    if (expectedVideoId) {
      var currentVideoId = videoIdFromUrl(location.href);
      if (currentVideoId !== expectedVideoId) {
        payload = { error: 'The YouTube video changed during extraction. Please try again.', videoId: expectedVideoId };
      } else if (!payload.videoId) {
        payload.videoId = expectedVideoId;
      }
    }
    payload.requestId = requestId;
    payload.debug = debug;
    if (window.__cpdownActiveTranscriptRequestId === requestId) {
      window.__cpdownActiveTranscriptRequestId = '';
      window.__cpdownTranscriptRunning = false;
    }
    chrome.runtime.sendMessage({ type: 'TRANSCRIPT_RESULT', payload: payload });
  }

  try {
    log('start, visibility=' + document.visibilityState + ', url=' + location.pathname + location.search);
    var playerData = null;

    // Read the current player's data immediately. Do not toggle captions or
    // wait for a PoToken unless a direct caption request actually needs it.
    try {
      playerData = await getPlayerData(2000);
      log('player data: from already loaded main-world script');
    } catch (firstErr) {
      log('player data: no answer, injecting main-world script');
      await new Promise(function (resolve) {
        var s = document.createElement('script');
        s.src = chrome.runtime.getURL('youtube-main-world.js');
        s.onload = function () { setTimeout(resolve, 500); };
        s.onerror = function () { setTimeout(resolve, 500); };
        (document.head || document.documentElement).appendChild(s);
      });
      try {
        playerData = await getPlayerData(2000);
        log('player data: ok after injection');
      } catch (secondErr) {
        log('player data: no answer after injection');
      }
    }

    var playerResponse = playerData && playerData.ytInitialPlayerResponse;
    var pot = playerData && playerData.pot;
    if (!playerResponse) {
      playerResponse = readInlineJson('ytInitialPlayerResponse');
      log('player response from page HTML: ' + (playerResponse ? 'found' : 'not found'));
    }
    if (!playerResponse) {
      send({ error: 'Could not get video data from YouTube' });
      return;
    }

    var videoDetails = playerResponse.videoDetails;
    var actualVideoId = videoDetails && (videoDetails.videoId || videoDetails.id);
    if (!expectedVideoId) expectedVideoId = actualVideoId || '';
    log('videoId expected=' + expectedVideoId + ' actual=' + actualVideoId);
    if (expectedVideoId && actualVideoId && expectedVideoId !== actualVideoId) {
      send({ error: 'YouTube returned stale video data. Please try again.' });
      return;
    }

    var title = (videoDetails && videoDetails.title) || 'YouTube Video';
    var captionTracks =
      playerResponse.captions &&
      playerResponse.captions.playerCaptionsTracklistRenderer &&
      playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks;
    log('caption tracks: ' + (captionTracks ? captionTracks.length : 0) + ', cached pot: ' + (pot ? 'yes' : 'no'));

    var plainText = '';

    // Method 1: fetch the caption track directly. Ask the player for a PoToken
    // only if YouTube returns an empty track.
    if (captionTracks && captionTracks.length > 0) {
      log('timedtext: tracks ' + listTracks(captionTracks));
      var webOrig = originalAudioLang(playerResponse);
      log('timedtext: original audio ' + (webOrig || 'unknown'));
      var webTrack = pickTrack(captionTracks, playerResponse.captions.playerCaptionsTracklistRenderer, webOrig);
      log('timedtext: track ' + describeTrack(webTrack));
      if (!isCurrentVideo()) { send({ error: 'The YouTube video changed during extraction.' }); return; }
      var srtUrl = cleanTrackUrl(webTrack.baseUrl) + '&fmt=srt&c=WEB' + (pot ? '&pot=' + encodeURIComponent(pot) : '');
      plainText = await fetchTrack(srtUrl, 'timedtext');
      if (!plainText && !pot) {
        log('timedtext: empty without PoToken; asking the player for one');
        if (!isCurrentVideo()) { send({ error: 'The YouTube video changed during extraction.' }); return; }
        var potData = null;
        try { potData = await getPlayerPot(7000); }
        catch (e) { log('player PoToken unavailable: ' + (e && e.message)); }
        pot = potData && potData.pot;
        log('player PoToken: ' + (pot ? 'received' : 'unavailable') +
          (potData && potData.note ? ' (' + potData.note + ')' : ''));
        if (!isCurrentVideo()) { send({ error: 'The YouTube video changed during extraction.' }); return; }
        if (pot) plainText = await fetchTrack(cleanTrackUrl(webTrack.baseUrl) + '&fmt=srt&c=WEB&pot=' + encodeURIComponent(pot), 'timedtext with PoToken');
      }
    }

    // Last resort: let YouTube render its own transcript and read that panel.
    if (!plainText && !isCurrentVideo()) { send({ error: 'The YouTube video changed during extraction.' }); return; }
    if (!plainText) {
      try {
        plainText = await readTranscriptFromPage(20);
      } catch (e) {
        log('page transcript: failed: ' + (e && e.message));
      }
    }

    if (!plainText) {
      if (!captionTracks || captionTracks.length === 0) {
        send({ error: 'No captions available for this video' });
      } else {
        send({ error: 'YouTube returned empty subtitles' });
      }
      return;
    }

    var markdown = '# ' + title + '\n\n' + plainText;
    // Rough token estimate: ~4 chars per token
    var tokenCount = Math.ceil(markdown.length / 4);
    log('done, ' + markdown.length + ' chars');
    send({ markdown: markdown, title: title, tokenCount: tokenCount, videoId: actualVideoId });
  } catch (e) {
    log('unexpected error: ' + (e && e.message));
    send({ error: (e && e.message) || 'Unknown error extracting transcript' });
  }

  function srtToText(srtText) {
    var lines = srtText.split('\n');
    var textLines = [];
    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (!trimmed || /^\d+$/.test(trimmed) || trimmed.indexOf('-->') !== -1) {
        continue;
      }
      textLines.push(trimmed);
    }
    return textLines.join('\n');
  }

  function parseSrt(srtText) {
    if (!/\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/.test(srtText || '')) return '';
    return srtToText(srtText);
  }

  async function fetchTrack(url, label) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 8000);
    try {
      var response = await fetch(url, { signal: controller.signal });
      var text = await response.text();
      log(label + ': HTTP ' + response.status + ', ' + text.length + ' chars');
      if (!isCurrentVideo()) return '';
      return response.ok ? parseSrt(text) : '';
    } catch (e) {
      log(label + ' failed: ' + (e && e.message));
      return '';
    } finally {
      clearTimeout(timer);
    }
  }

  function videoIdFromUrl(url) {
    try {
      var parsed = new URL(url);
      var host = parsed.hostname.toLowerCase();
      var parts = parsed.pathname.split('/').filter(Boolean);
      if (host === 'youtu.be') return parts[0] || '';
      if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
        return parsed.searchParams.get('v') ||
          (['shorts', 'live', 'embed'].indexOf(parts[0]) !== -1 ? parts[1] : '');
      }
    } catch (_) {}
    return '';
  }

  function isCurrentVideo() {
    return isSameVideo();
  }

  function isSameVideo() {
    return !expectedVideoId || videoIdFromUrl(location.href) === expectedVideoId;
  }

  // The response to the page's own transcript request, caught by youtube-main-world.js.
  function getCapturedTranscript() {
    return new Promise(function (resolve) {
      var requestId = 'tr_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      var timer;
      function handler(event) {
        if (event.source === window && event.data && event.data.type === 'CPDOWN_PAGE_TRANSCRIPT' &&
            event.data.requestId === requestId) {
          window.removeEventListener('message', handler);
          clearTimeout(timer);
          resolve(event.data.data || '');
        }
      }
      window.addEventListener('message', handler);
      window.postMessage({ type: 'CPDOWN_GET_PAGE_TRANSCRIPT', requestId: requestId }, '*');
      timer = setTimeout(function () { window.removeEventListener('message', handler); resolve(''); }, 500);
    });
  }

  function segmentsFromResponse(data) {
    var segments = [];
    collect(data, function (node) {
      var seg = node.transcriptSegmentRenderer;
      if (seg && seg.snippet) {
        var text = seg.snippet.simpleText ||
          (seg.snippet.runs || []).map(function (r) { return r.text; }).join('');
        if (text && text.trim()) segments.push(text.trim());
      }
    });
    return segments;
  }

  function transcriptLinesFromDom() {
    var lines = [];
    // YouTube keeps hidden panels in the page; prefer the one that is shown.
    var panel = getTranscriptPanel();
    var root = isPanelVisible(panel) && panel.querySelector(SEGMENTS) ? panel : document;
    var old = root.querySelectorAll('ytd-transcript-segment-renderer .segment-text');
    for (var i = 0; i < old.length; i++) lines.push(old[i].textContent || '');
    var items = root.querySelectorAll('transcript-segment-view-model');
    for (var j = 0; j < items.length; j++) {
      var textNode = items[j].querySelector('.ytAttributedStringHost, .yt-core-attributed-string, span[role="text"]');
      if (textNode) { lines.push(textNode.textContent || ''); continue; }
      // Unknown markup: take everything except the timestamp.
      var copy = items[j].cloneNode(true);
      var stamps = copy.querySelectorAll('[class*="imestamp"]');
      for (var k = 0; k < stamps.length; k++) stamps[k].remove();
      lines.push(copy.textContent || '');
    }
    return lines.map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }

  // Use the native transcript panel only as a last resort. Do not toggle it if
  // the user already has it open, and close it again if we opened it ourselves.
  async function readTranscriptFromPage(maxPolls) {
    if (!isCurrentVideo()) return '';
    var button = findTranscriptButton();
    // Segments may stay in a hidden panel, possibly from the previous video.
    var leftovers = transcriptLinesFromDom().join('\n');
    var isOpen = isPanelVisible(getTranscriptPanel()) || !!(button && (
      button.getAttribute('aria-expanded') === 'true' ||
      button.getAttribute('aria-pressed') === 'true' ||
      /hide transcript|скрыть расшифровку/i.test((button.getAttribute('aria-label') || '') + ' ' + button.textContent)
    ));
    if (!isOpen && !button) {
      log('page transcript: button not found');
      return '';
    }
    var openedByUs = !isOpen;
    var userChanged = false;
    function onUserClick(event) {
      if (!event.isTrusted) return;
      var target = event.target;
      var currentPanel = getTranscriptPanel();
      if ((button && (target === button || button.contains(target))) ||
          (currentPanel && currentPanel.contains(target))) userChanged = true;
    }
    document.addEventListener('click', onUserClick, true);
    if (openedByUs) {
      window.postMessage({ type: 'CPDOWN_CLEAR_PAGE_TRANSCRIPT' }, '*');
      button.click();
    }
    var lastCount = -1, lines = [], result = '';
    try {
      for (var i = 0; i < maxPolls; i++) {
        await new Promise(function (resolve) { setTimeout(resolve, 300); });
        if (!isCurrentVideo()) break;
        var captured = openedByUs ? await getCapturedTranscript() : '';
        if (captured) {
          var segments = [];
          try { segments = segmentsFromResponse(JSON.parse(captured)); } catch (_) {}
          log('page transcript: caught page response, ' + captured.length + ' chars, ' + segments.length + ' segments');
          if (segments.length) { result = segments.join('\n'); break; }
        }
        lines = transcriptLinesFromDom();
        // Give the panel time to replace leftovers; the same text later is a real answer.
        if (openedByUs && leftovers && i < 10 && lines.join('\n') === leftovers) continue;
        if (lines.length > 0 && lines.length === lastCount) break;
        lastCount = lines.length;
      }
      if (!result) result = lines.join('\n');
    } finally {
      document.removeEventListener('click', onUserClick, true);
      if (openedByUs && !userChanged && isSameVideo()) closeTranscriptPanel(button);
    }
    log('page transcript: ' + lines.length + ' lines on the page, items: ' +
      document.querySelectorAll('ytd-transcript-segment-renderer, transcript-segment-view-model').length);
    return result;
  }

  function findTranscriptButton() {
    var structuralButton = document.querySelector('ytd-video-description-transcript-section-renderer button');
    if (structuralButton) return structuralButton;
    var buttons = document.querySelectorAll('ytd-video-description-transcript-section-renderer button, button[aria-label*="transcript" i], button[aria-label*="расшифров" i]');
    for (var i = 0; i < buttons.length; i++) {
      var label = (buttons[i].getAttribute('aria-label') || '') + ' ' + (buttons[i].textContent || '');
      if (/show transcript|hide transcript|показать расшифровку|скрыть расшифровку/i.test(label)) return buttons[i];
    }
    return null;
  }

  function getTranscriptPanel() {
    // The classic panel, the 2026 one, or whichever panel holds the lines.
    var panels = Array.from(document.querySelectorAll(
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"],' +
      'ytd-engagement-panel-section-list-renderer[target-id="PAmodern_transcript_view"]'));
    document.querySelectorAll(SEGMENTS).forEach(function (segment) {
      var owner = segment.closest('ytd-engagement-panel-section-list-renderer');
      if (owner && panels.indexOf(owner) === -1) panels.push(owner);
    });
    return panels.filter(isPanelVisible)[0] || panels[0] || null;
  }

  function isPanelVisible(panel) {
    return !!(panel && panel.getBoundingClientRect().height > 0 && getComputedStyle(panel).display !== 'none');
  }

  function closeTranscriptPanel(button) {
    var panel = getTranscriptPanel();
    if (!panel) return;
    var closeButtons = panel.querySelectorAll('button[aria-label*="close" i], button[aria-label*="закрыть" i]');
    for (var i = 0; i < closeButtons.length; i++) {
      var rect = closeButtons[i].getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) { closeButtons[i].click(); return; }
    }
    if (button && button.isConnected && (
      button.getAttribute('aria-expanded') === 'true' ||
      button.getAttribute('aria-pressed') === 'true' ||
      /hide transcript|скрыть расшифровку/i.test((button.getAttribute('aria-label') || '') + ' ' + button.textContent)
    )) button.click();
  }

  // Picks the track in the language spoken in the video:
  // the auto-generated (asr) track tells the spoken language;
  // a manual track in that language is preferred over the asr one.
  // Language of the original audio. Videos with auto-dubbing have several
  // audio tracks (and an auto-generated caption track for each of them).
  function originalAudioLang(response) {
    var formats = (response && response.streamingData && response.streamingData.adaptiveFormats) || [];
    var byFlag = '', byName = '';
    for (var i = 0; i < formats.length; i++) {
      var audio = formats[i].audioTrack;
      if (!audio || !audio.id) continue;
      var lang = baseLang(String(audio.id).split('.')[0]);
      if (!byFlag && audio.isAutoDubbed === false) byFlag = lang;
      if (!byName && /original|оригинал/i.test(audio.displayName || '')) byName = lang;
    }
    return byName || byFlag;
  }

  function pickTrack(tracks, renderer, originalLang) {
    if (originalLang) {
      var manualOrig = null, asrOrig = null;
      for (var t = 0; t < tracks.length; t++) {
        if (baseLang(tracks[t].languageCode) !== originalLang) continue;
        if (isAsr(tracks[t])) { if (!asrOrig) asrOrig = tracks[t]; }
        else if (!manualOrig) manualOrig = tracks[t];
      }
      if (manualOrig || asrOrig) return manualOrig || asrOrig;
    }
    var asr = null;
    var asrTracks = tracks.filter(isAsr);
    if (asrTracks.length > 1) {
      // Several auto-generated tracks and unknown original: prefer the browser language
      var prefs = (navigator.languages || [navigator.language || '']).map(baseLang);
      for (var p = 0; p < prefs.length && !asr; p++) {
        for (var q = 0; q < asrTracks.length; q++) {
          if (baseLang(asrTracks[q].languageCode) === prefs[p]) { asr = asrTracks[q]; break; }
        }
      }
    }
    if (!asr) asr = asrTracks[0] || null;
    if (asr) {
      var spoken = baseLang(asr.languageCode);
      for (var j = 0; j < tracks.length; j++) {
        if (tracks[j].kind !== 'asr' && baseLang(tracks[j].languageCode) === spoken) return tracks[j];
      }
      return asr;
    }
    // No auto-generated track: use the track YouTube itself shows by default
    var audio = renderer && renderer.audioTracks && renderer.audioTracks[renderer.defaultAudioTrackIndex || 0];
    if (audio && typeof audio.defaultCaptionTrackIndex === 'number' && tracks[audio.defaultCaptionTrackIndex]) {
      return tracks[audio.defaultCaptionTrackIndex];
    }
    return tracks[0];
  }

  function isAsr(track) {
    return track.kind === 'asr' || /^a\./.test(track.vssId || '');
  }

  function listTracks(tracks) {
    return tracks.map(describeTrack).join(', ');
  }

  function baseLang(code) {
    return String(code || '').toLowerCase().split('-')[0];
  }

  function describeTrack(track) {
    return (track.languageCode || '?') + (isAsr(track) ? ' (auto)' : '');
  }

  // Drops format and auto-translation parameters from a caption track URL.
  function cleanTrackUrl(url) {
    return url.replace(/&(fmt|tlang)=[^&]*/g, '');
  }

  // Reads a JSON object assigned in an inline <script> of the initially loaded page.
  function readInlineJson(name) {
    var scripts = document.querySelectorAll('script');
    var marker = name + ' = ';
    for (var i = 0; i < scripts.length; i++) {
      var text = scripts[i].textContent || '';
      var at = text.indexOf(marker);
      if (at === -1) continue;
      var start = text.indexOf('{', at);
      if (start === -1) continue;
      var end = findJsonEnd(text, start);
      if (end === -1) continue;
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch (_) {}
    }
    return null;
  }

  function findJsonEnd(text, start) {
    var depth = 0, inString = false, escaped = false;
    for (var i = start; i < text.length; i++) {
      var ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function collect(root, visit) {
    var stack = [root];
    while (stack.length) {
      var node = stack.pop();
      if (!node || typeof node !== 'object') continue;
      visit(node);
      // Push children in reverse so they are visited in document order.
      var keys = Object.keys(node);
      for (var i = keys.length - 1; i >= 0; i--) {
        var child = node[keys[i]];
        if (child && typeof child === 'object') stack.push(child);
      }
    }
  }

  function getPlayerData(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var requestId = 'ctx_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      var timer;
      function handler(event) {
        if (
          event.source === window &&
          event.data.type === 'YT_INITIAL_PLAYER_RESPONSE' &&
          event.data.requestId === requestId
        ) {
          window.removeEventListener('message', handler);
          clearTimeout(timer);
          resolve(event.data.data);
        }
      }
      window.addEventListener('message', handler);
      timer = setTimeout(function () {
        window.removeEventListener('message', handler);
        reject(new Error('Timeout waiting for YouTube player data'));
      }, timeoutMs);
      window.postMessage({ type: 'GET_YT_INITIAL_PLAYER_RESPONSE', requestId: requestId }, '*');
    });
  }

  function getPlayerPot(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var requestId = 'pot_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      var timer;
      function handler(event) {
        if (
          event.source === window &&
          event.data.type === 'YT_POT_RESPONSE' &&
          event.data.requestId === requestId
        ) {
          window.removeEventListener('message', handler);
          clearTimeout(timer);
          resolve(event.data.data);
        }
      }
      window.addEventListener('message', handler);
      timer = setTimeout(function () {
        window.removeEventListener('message', handler);
        reject(new Error('Timeout waiting for YouTube caption token'));
      }, timeoutMs);
      window.postMessage({ type: 'GET_YT_POT', requestId: requestId }, '*');
    });
  }
})();
