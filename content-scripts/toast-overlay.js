(function () {
  if (window.__cpdownToastInjected) return;
  window.__cpdownToastInjected = true;

  // The toast lives in a shadow root, so page styles don't leak in and ours don't leak out.
  var TOAST_CSS =
    ':host{all:initial}' +
    '.toast{--bg:#fff;--fg:#111214;--muted:#6b6f78;--line:#e7e8eb;--soft:#f4f5f6;--acc:#111214;--acc-fg:#fff;--ok:#2fa36b;--err:#d33c3c;' +
    'position:fixed;top:24px;right:24px;z-index:2147483647;width:380px;max-width:calc(100vw - 32px);box-sizing:border-box;' +
    'display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:12px;background:var(--bg);color:var(--fg);' +
    'border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.14);font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
    'animation:in .25s ease-out;transition:opacity .2s,transform .2s}' +
    '.toast.dark{--bg:#1b1c20;--fg:#f0f1f3;--muted:#989ca6;--line:#2e3036;--soft:#26282d;--acc:#f0f1f3;--acc-fg:#141518;--err:#ff7b7b;box-shadow:0 10px 30px rgba(0,0,0,.5)}' +
    '.toast.out{opacity:0;transform:translateY(-8px)}' +
    '@keyframes in{from{opacity:0;transform:translateY(-8px)}}' +
    '@media (prefers-reduced-motion:reduce){.toast{animation:none;transition:none}}' +
    '.head{display:flex;gap:10px;align-items:flex-start}' +
    '.mark{flex:none;width:22px;height:22px;border-radius:50%;background:var(--ok);color:#fff;display:grid;place-items:center}' +
    '.toast.error .mark{background:var(--err)}' +
    '.text{flex:1;min-width:0}' +
    '.title{font-weight:600;font-size:14px}' +
    '.sub{color:var(--muted);font-size:12.5px;overflow-wrap:anywhere}' +
    '.toast.error .sub{color:var(--fg)}' +
    'button{font:inherit;color:inherit;cursor:pointer;margin:0}' +
    'button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}' +
    '.close{flex:none;width:24px;height:24px;border:0;border-radius:6px;background:none;color:var(--muted);display:grid;place-items:center;padding:0}' +
    '.close:hover{background:var(--soft);color:var(--fg)}' +
    '.btns{display:flex;gap:6px;flex-wrap:wrap}' +
    '.btn{font-size:13px;padding:6px 12px;border-radius:8px;border:1px solid var(--line);background:var(--bg)}' +
    '.btn:hover{background:var(--soft)}' +
    '.btn.primary{background:var(--acc);color:var(--acc-fg);border-color:var(--acc)}' +
    '.btn.primary:hover{opacity:.88}' +
    '.menu{border-top:1px solid var(--line);padding-top:8px;display:flex;flex-direction:column;gap:1px}' +
    '.hint{color:var(--muted);font-size:12px;padding:0 4px 4px}' +
    '.item{display:flex;align-items:center;gap:4px;padding:2px 4px;border-radius:6px}' +
    '.item:hover{background:var(--soft)}' +
    '.name{flex:1;min-width:0;text-align:left;border:0;background:none;padding:5px 0;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.site{flex:none;min-width:24px;height:22px;padding:0 5px;border:0;border-radius:6px;color:#fff;font-size:10px;font-weight:700;letter-spacing:.02em}' +
    '.site:hover{filter:brightness(1.12)}' +
    '.foot{color:var(--muted);font-size:11.5px;padding:6px 4px 0}';

  var ICON_OK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  var ICON_ERR = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"><line x1="12" y1="6" x2="12" y2="13"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
  var ICON_X = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function isDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  // Shows a short label on a button, then puts the original text back
  function flashLabel(button, label, ms) {
    if (!button._label) button._label = button.textContent;
    button.textContent = label;
    clearTimeout(button._flashTimer);
    button._flashTimer = setTimeout(function () { button.textContent = button._label; }, ms || 2000);
  }

  function saveFile(markdown, name) {
    var safeName = name.replace(/[/\\?%*:|"<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'cpdown';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' }));
    a.download = safeName + '.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  function showOverlay(payload) {
    var isError = !!payload.error;
    var markdown = payload.markdown;
    var title = payload.title || 'YouTube Video';
    var tokenCount = payload.tokenCount || Math.ceil((markdown || '').length / 4);

    // Remove previous cpdown toast if any
    var old = document.getElementById('cpdown-toast-root');
    if (old) old.remove();

    var host = document.createElement('div');
    host.id = 'cpdown-toast-root';
    var shadow = host.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = TOAST_CSS;
    shadow.appendChild(style);

    var toast = el('div', 'toast' + (isDark() ? ' dark' : '') + (isError ? ' error' : ''));
    toast.setAttribute('role', isError ? 'alert' : 'status');
    toast._host = host;

    // --- head: icon, title, details, close ---
    var head = el('div', 'head');
    var mark = el('span', 'mark');
    mark.innerHTML = isError ? ICON_ERR : ICON_OK;
    var text = el('div', 'text');
    var heading = payload.kind === 'page' ? 'Markdown готов'
      : payload.kind === 'selection' ? 'Выделение готово' : 'Субтитры готовы';
    var details = [title, tokenCount.toLocaleString('ru-RU') + ' токенов'];
    if (payload.removedLines) details.push('убрано строк мусора: ' + payload.removedLines);
    text.appendChild(el('div', 'title', isError ? 'cpdown: ошибка' : heading));
    text.appendChild(el('div', 'sub', isError ? payload.error : details.join(' · ')));
    var closeBtn = el('button', 'close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Закрыть');
    closeBtn.innerHTML = ICON_X;
    closeBtn.onclick = function () { closeToast(toast); };
    head.appendChild(mark);
    head.appendChild(text);
    head.appendChild(closeBtn);
    toast.appendChild(head);

    // --- buttons ---
    var btns = el('div', 'btns');
    toast.appendChild(btns);

    if (isError) {
      // "Copy log" puts the error and the step log into the clipboard for a bug report
      var logBtn = el('button', 'btn', 'Скопировать лог');
      logBtn.type = 'button';
      logBtn.onclick = function () {
        var log = 'cpdown error: ' + payload.error + '\n' + (payload.debug || []).join('\n');
        navigator.clipboard.writeText(log).then(function () {
          flashLabel(logBtn, 'Скопировано!');
        }).catch(function () {
          flashLabel(logBtn, 'Не получилось');
        });
      };
      btns.appendChild(logBtn);
    } else {
      var copyBtn = el('button', 'btn', 'Копировать');
      copyBtn.type = 'button';
      copyBtn.onclick = function () {
        navigator.clipboard.writeText(markdown).then(function () {
          flashLabel(copyBtn, 'Скопировано!');
        }).catch(function () {
          flashLabel(copyBtn, 'Не получилось');
        });
      };

      // "Для ИИ": picks a prompt template and copies prompt + markdown
      var aiBtn = el('button', 'btn primary', 'Для ИИ ▾');
      aiBtn.type = 'button';
      aiBtn.setAttribute('aria-expanded', 'false');
      aiBtn.onclick = function () {
        // Keep the toast open while the user is choosing a template
        clearTimeout(toast._autoTimer);
        togglePromptMenu(toast, aiBtn, markdown);
      };

      var saveBtn = el('button', 'btn', 'Сохранить .md');
      saveBtn.type = 'button';
      saveBtn.onclick = function () {
        // A file never needs the ``` wrapper, and it would break the YAML header
        saveFile(payload.fileMarkdown || markdown, title || 'transcript');
      };

      btns.appendChild(copyBtn);
      btns.appendChild(aiBtn);
      btns.appendChild(saveBtn);

      if (payload.selectionMarkdown) {
        var selBtn = el('button', 'btn', 'Сохранить выделение');
        selBtn.type = 'button';
        selBtn.title = 'Сохранить в .md только выделенный текст';
        selBtn.onclick = function () { saveFile(payload.selectionMarkdown, (title || 'page') + ' - выделение'); };
        btns.appendChild(selBtn);
      }
    }

    shadow.appendChild(toast);
    document.documentElement.appendChild(host);

    // Hovering keeps the toast open; leaving restarts the timer
    var delay = isError ? 60000 : 15000;
    toast.onmouseenter = function () { clearTimeout(toast._autoTimer); };
    toast.onmouseleave = function () {
      if (toast.querySelector('.menu')) return;
      toast._autoTimer = setTimeout(function () { closeToast(toast); }, delay);
    };
    toast._autoTimer = setTimeout(function () { closeToast(toast); }, delay);

    // "Copy selection for AI" opens the template menu right away
    if (payload.openAiMenu && !isError) {
      setTimeout(function () { aiBtn.click(); }, 50);
    }
  }

  // Defaults are shared with the options page through shared-config.js.
  var CONFIG = window.CPDOWN_CONFIG;
  if (!CONFIG) throw new Error('cpdown shared-config.js was not loaded');
  var DEFAULT_PROMPT_TEMPLATES = CONFIG.promptTemplates;
  var AI_SITES = CONFIG.aiSites;

  function loadPromptTemplates(callback) {
    var allIds = AI_SITES.map(function (site) { return site.id; });
    try {
      chrome.storage.sync.get(['cpdownPromptTemplates', 'cpdownAiSites', 'cpdownAutoPaste'], function (data) {
        var list = data && data.cpdownPromptTemplates;
        var ids = data && Array.isArray(data.cpdownAiSites) ? data.cpdownAiSites : allIds;
        callback(
          Array.isArray(list) && list.length ? list : DEFAULT_PROMPT_TEMPLATES,
          AI_SITES.filter(function (site) { return ids.indexOf(site.id) !== -1; }),
          !(data && data.cpdownAutoPaste === false)
        );
      });
    } catch (e) {
      callback(DEFAULT_PROMPT_TEMPLATES, AI_SITES, false);
    }
  }

  function closePromptMenu(toast) {
    var menu = toast && toast.querySelector('.menu');
    if (menu) menu.remove();
    var aiBtn = toast && toast.querySelector('[aria-expanded]');
    if (aiBtn) aiBtn.setAttribute('aria-expanded', 'false');
  }

  // The menu opens inside the toast, under the buttons
  function togglePromptMenu(toast, anchor, markdown) {
    if (toast.querySelector('.menu')) {
      closePromptMenu(toast);
      return;
    }
    loadPromptTemplates(function (templates, sites, autoPaste) {
      var menu = el('div', 'menu');
      menu.appendChild(el('div', 'hint', sites.length
        ? (autoPaste ? 'Название копирует, значок вставляет в чат' : 'Название копирует, значок копирует и открывает чат')
        : 'Выберите промпт'));

      templates.forEach(function (template) {
        var row = el('div', 'item');
        var item = el('button', 'name', template.name || 'Без названия');
        item.type = 'button';
        item.title = 'Скопировать: ' + (template.text || '');
        item.onclick = function () { copyWithPrompt(template, null); };
        row.appendChild(item);

        sites.forEach(function (site) {
          var siteBtn = el('button', 'site', site.short);
          siteBtn.type = 'button';
          siteBtn.style.background = site.color;
          siteBtn.title = (autoPaste ? 'Вставить в ' : 'Скопировать и открыть ') + site.name;
          siteBtn.setAttribute('aria-label', siteBtn.title);
          siteBtn.onclick = function () { copyWithPrompt(template, site); };
          row.appendChild(siteBtn);
        });
        menu.appendChild(row);
      });

      // Copies prompt + markdown; with a site, background-ai.js also opens it and pastes the text
      function copyWithPrompt(template, site) {
        closePromptMenu(toast);
        var text = (template.text ? template.text.trim() + '\n\n' : '') + markdown;
        // Copy first: a page that lost focus to the new tab may not write to the clipboard
        navigator.clipboard.writeText(text).then(function () {
          flashLabel(anchor, site && !autoPaste ? 'Скопировано, вставьте Ctrl+V' : 'Скопировано!', site ? 4000 : 2000);
        }, function () {
          flashLabel(anchor, 'Не скопировалось');
        }).then(function () {
          if (site) return chrome.runtime.sendMessage({ type: 'OPEN_AI_CHAT', siteId: site.id, text: text, paste: autoPaste });
        }).catch(function () {
          // The extension was reloaded, so this page can no longer reach it
          window.open(site.url, '_blank', 'noopener');
        });
        clearTimeout(toast._autoTimer);
        toast._autoTimer = setTimeout(function () { closeToast(toast); }, 15000);
      }

      menu.appendChild(el('div', 'foot', 'Шаблоны и чаты меняются в настройках cpdown'));
      toast.appendChild(menu);
      anchor.setAttribute('aria-expanded', 'true');
    });
  }

  function closeToast(toast) {
    if (!toast || !toast._host || !toast._host.parentNode) return;
    clearTimeout(toast._autoTimer);
    toast.classList.add('out');
    setTimeout(function () {
      if (toast._host.parentNode) toast._host.remove();
    }, 220);
  }

  // Junk cleanup for regular pages; settings are edited on the options page.
  var DEFAULT_CLEANUP_PHRASES = CONFIG.cleanupPhrases;
  var SHARE_WORDS = /^(twitter|x|facebook|vk|вконтакте|telegram|телеграм|whatsapp|linkedin|reddit|одноклассники|ok|email|e-mail|pinterest|threads)$/i;

  // Removes short lines that start with a stop phrase and lines made only of share links.
  function cleanupMarkdown(markdown, phrases) {
    var lowered = phrases.map(function (p) { return p.trim().toLowerCase(); }).filter(Boolean);
    var removed = 0;
    var kept = markdown.split('\n').filter(function (line) {
      var links = line.match(/\[([^\]]*)\]\([^)]*\)/g);
      var rest = line.replace(/\[([^\]]*)\]\([^)]*\)/g, '').replace(/[\s|•·,–—-]/g, '');
      if (links && !rest && links.every(function (l) { return SHARE_WORDS.test(l.replace(/^\[|\]\(.*$/g, '').trim()); })) {
        removed++;
        return false;
      }
      var plain = line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[\s#>*_\-+\d.)]+/, '')
        .replace(/[*_`]/g, '').trim().toLowerCase();
      if (plain && plain.length <= 150 && lowered.some(function (p) { return plain.indexOf(p) === 0; })) {
        removed++;
        return false;
      }
      return true;
    });
    return { markdown: kept.join('\n').replace(/\n{3,}/g, '\n\n').trim(), removed: removed };
  }

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.documentElement.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    area.remove();
    return ok;
  }

  // With the toast switched off there is no Copy button, so copy right away.
  // An error is still shown: otherwise the click would look like it worked.
  function copySilently(payload) {
    function fallback() {
      if (!legacyCopy(payload.markdown)) showOverlay({ error: 'Не удалось скопировать. Кликните по странице и попробуйте ещё раз.' });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload.markdown).catch(fallback);
    } else fallback();
  }

  function deliver(payload) {
    if (payload.silent) copySilently(payload);
    else showOverlay(payload);
  }

  // ---------- source header ----------
  function cleanUrl(href) {
    try {
      var url = new URL(href);
      Array.from(url.searchParams.keys()).forEach(function (key) {
        if (/^(utm_.+|fbclid|gclid|yclid|igshid)$/i.test(key)) url.searchParams.delete(key);
      });
      return url.href.replace(/#?:~:text=.*$/, '');
    } catch (_) {
      return href || '';
    }
  }

  // Author and date from the page's own metadata: meta tags first, then JSON-LD.
  function pageMeta() {
    function meta(selector) {
      var node = document.querySelector(selector);
      return node ? (node.getAttribute('content') || '').trim() : '';
    }
    var author = meta('meta[name="author"]') || meta('meta[property="article:author"]');
    var date = meta('meta[property="article:published_time"]') || meta('meta[itemprop="datePublished"]');
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (script) {
      if (author && date) return;
      try {
        var data = JSON.parse(script.textContent);
        [].concat((data && data['@graph']) || data).forEach(function (item) {
          if (!item || !item.datePublished) return;
          if (!date) date = String(item.datePublished);
          if (!author) {
            author = [].concat(item.author || []).map(function (a) {
              return typeof a === 'string' ? a : (a && typeof a.name === 'string' ? a.name : '');
            }).filter(Boolean).join(', ');
          }
        });
      } catch (_) {}
    });
    var host = location.hostname.replace(/^www\./, '');
    var handle = /^(x|twitter)\.com$/.test(host) && location.pathname.match(/^\/([^/]+)\/(status|article)\//);
    if (handle && handle[1] !== 'i') author = '@' + handle[1];
    return { title: document.title, url: location.href, author: author, date: date };
  }

  // format: 'text' (lines under the title), 'yaml' (Obsidian properties) or 'none'
  function addSource(markdown, meta, format) {
    if (format === 'none') return markdown;
    var line = function (value) { return String(value || '').replace(/\s+/g, ' ').trim(); };
    var url = cleanUrl(meta.url);
    var author = /^https?:/i.test(line(meta.author)) ? '' : line(meta.author);
    var date = (String(meta.date || '').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
    if (format === 'yaml') {
      // A JSON string is also a valid YAML string
      return ['---', 'title: ' + JSON.stringify(line(meta.title)), 'source: ' + JSON.stringify(url)]
        .concat(author ? 'author: ' + JSON.stringify(author) : [], date ? 'published: ' + date : [], '---')
        .join('\n') + '\n\n' + markdown;
    }
    var header = ['- **Источник:** ' + url]
      .concat(author ? '- **Автор:** ' + author : [], date ? '- **Дата:** ' + date : []).join('\n');
    var heading = markdown.match(/^\s*(?:# [^\n]*|[^\n]+\n=+[ \t]*)(?:\n|$)/);
    if (!heading) return header + '\n\n' + markdown;
    return heading[0].trim() + '\n\n' + header + '\n\n' + markdown.slice(heading[0].length).replace(/^\n+/, '');
  }

  // The outer fence must be longer than any fence inside the text
  function wrapInFence(markdown) {
    var longest = (markdown.match(/`{3,}/g) || []).reduce(function (max, run) { return Math.max(max, run.length); }, 2);
    var fence = '`'.repeat(longest + 1);
    return fence + 'md\n' + markdown + '\n' + fence;
  }

  // Used by the X.com context menu (background-xcom.js)
  window.__cpdownWithSource = function (markdown, meta) {
    return chrome.storage.sync.get('cpdownSourceFormat').then(function (data) {
      return addSource(markdown, meta, data.cpdownSourceFormat);
    }, function () { return addSource(markdown, meta); });
  };

  function prepare(payload, settings) {
    var original = payload.markdown || '';
    var markdown = original;
    if (payload.kind === 'page') {
      // On X.com a short line like "Реклама..." is somebody's post, not junk
      var isX = /(^|\.)(x|twitter)\.com$/.test(location.hostname);
      if (settings.cpdownCleanupEnabled !== false && !isX) {
        var phrases = Array.isArray(settings.cpdownCleanupPhrases) ? settings.cpdownCleanupPhrases : DEFAULT_CLEANUP_PHRASES;
        var result = cleanupMarkdown(markdown, phrases);
        if (result.removed) {
          markdown = result.markdown;
          payload.removedLines = result.removed;
        }
      }
    }
    var meta = payload.meta || pageMeta();
    markdown = addSource(markdown, meta, settings.cpdownSourceFormat);
    if (payload.selectionMarkdown) {
      payload.selectionMarkdown = addSource(payload.selectionMarkdown, meta, settings.cpdownSourceFormat);
    }
    payload.fileMarkdown = markdown;
    payload.markdown = payload.wrap ? wrapInFence(markdown) : markdown;
    payload.tokenCount = Math.round((payload.tokenCount || Math.ceil(original.length / 4)) *
      payload.markdown.length / Math.max(1, original.length));
    return payload;
  }

  // Used by content.js (toolbar button / shortcut) and background.js (selection menu)
  window.__cpdownShowOverlay = function (payload) {
    if (payload.error) {
      showOverlay(payload);
      return;
    }
    if (payload.kind === 'page') {
      // Left by save-selection.js when the page was copied with text selected
      payload.selectionMarkdown = window.__cpdownPendingSelection || '';
      window.__cpdownPendingSelection = '';
    }
    try {
      chrome.storage.sync.get(['cpdownCleanupEnabled', 'cpdownCleanupPhrases', 'cpdownSourceFormat'], function (data) {
        deliver(prepare(payload, data || {}));
      });
    } catch (e) {
      deliver(prepare(payload, {}));
    }
  };

  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type === 'SHOW_TRANSCRIPT_TOAST') {
      window.__cpdownShowOverlay(msg.payload);
    }
  });
})();
