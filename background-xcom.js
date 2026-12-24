(() => {
  const MENU_ID = "cpdown-xcom-markdown";

  function isXUrl(url) {
    try {
      const parsed = new URL(url || "");
      const host = parsed.hostname.toLowerCase();
      return host === "x.com" || host.endsWith(".x.com") || host === "twitter.com" || host.endsWith(".twitter.com");
    } catch {
      return false;
    }
  }

  function createMenu() {
    chrome.contextMenus.remove(MENU_ID, () => {
      chrome.runtime.lastError;
      chrome.contextMenus.create({
        id: MENU_ID,
        title: "Скопировать X.com в Markdown",
        contexts: ["page", "selection"],
        documentUrlPatterns: ["https://x.com/*", "https://twitter.com/*"]
      });
    });
  }

  chrome.runtime.onInstalled.addListener(createMenu);
  chrome.runtime.onStartup.addListener(createMenu);
  createMenu();

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab?.id || !isXUrl(info.pageUrl || tab.url)) return;

    // The source header is built by toast-overlay.js, which old tabs may not have yet.
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["shared-config.js", "content-scripts/toast-overlay.js"]
    }).then(() => runInTab(tab.id, false))
      .catch((error) => console.error("[cpdown] X.com copy failed:", error));
  });

  // Used by the toolbar button (background.js). Returns Markdown for a post with its
  // replies and for the redesigned X, or "" so that the usual page parser handles everything else.
  self.cpdownExtractX = async (tabId, url) => {
    if (!isXUrl(url)) return "";
    try {
      const [injection] = await runInTab(tabId, true);
      return injection?.result?.markdown || "";
    } catch (error) {
      console.error("[cpdown] X.com extraction failed:", error);
      return "";
    }
  };

  function runInTab(tabId, extractOnly) {
    return chrome.scripting.executeScript({
      target: { tabId },
      args: [extractOnly],
      func: async (extractOnly) => {
        const UI_LINE_PATTERNS = [
          /^(reply|replies|repost|reposts|quote|quotes|like|likes|view|views|share|bookmark|bookmarks)$/i,
          /^(follow|following|subscribe|subscribed|sign in|log in|create account|show more|show this thread)$/i,
          /^\d+([.,]\d+)?\s*[kmb]?$/i,
          /^\d+\s+(reply|replies|repost|reposts|quote|quotes|like|likes|view|views)$/i
        ];

        const LANG_MARKERS = new Set(["python", "bash", "sh", "shell", "yaml", "yml", "json", "javascript", "js"]);

        function normalizeSpaces(value) {
          return String(value || "")
            .replace(/\u00a0/g, " ")
            .replace(/[ \t]+/g, " ")
            .replace(/\n[ \t]+/g, "\n")
            .replace(/[ \t]+\n/g, "\n")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
        }

        function isUiLine(line) {
          const value = normalizeSpaces(line);
          return !value || UI_LINE_PATTERNS.some((pattern) => pattern.test(value));
        }

        function escapeInline(value) {
          return String(value || "").replace(/[ \t]+/g, " ");
        }

        function absoluteUrl(href) {
          try { return new URL(href, location.href).href; } catch { return href || ""; }
        }

        function codeFence(text, lang = "") {
          const value = String(text || "").replace(/\n{3,}/g, "\n\n").trim();
          if (!value) return "";
          const fence = value.includes("```") ? "````" : "```";
          return `\n\n${fence}${lang}\n${value}\n${fence}\n\n`;
        }

        function nodeToMarkdown(node, insideCode = false) {
          if (!node) return "";
          if (node.nodeType === Node.TEXT_NODE) return insideCode ? (node.nodeValue || "") : escapeInline(node.nodeValue || "");
          if (node.nodeType !== Node.ELEMENT_NODE) return "";

          const tag = node.tagName.toLowerCase();
          if (["script", "style", "svg", "canvas", "button", "nav"].includes(tag)) return "";
          if (node.getAttribute("role") === "button") return "";

          if (tag === "pre") return codeFence(node.textContent || "");
          if (tag === "code") {
            const parentTag = node.parentElement?.tagName?.toLowerCase();
            if (parentTag === "pre") return codeFence(node.textContent || "");
            const text = (node.textContent || "").replace(/`/g, "\\`").trim();
            return text ? `\`${text}\`` : "";
          }

          const children = Array.from(node.childNodes).map((child) => nodeToMarkdown(child, insideCode || tag === "code" || tag === "pre")).join("");
          const inner = normalizeSpaces(children);

          if (tag === "br") return "\n";
          if (/^h[1-6]$/.test(tag)) return inner ? `\n\n${"#".repeat(Number(tag[1]))} ${inner}\n\n` : "";
          if (tag === "p") return inner ? `\n\n${inner}\n\n` : "";
          if (tag === "strong" || tag === "b") return inner ? `**${inner}**` : "";
          if (tag === "em" || tag === "i") return inner ? `*${inner}*` : "";
          if (tag === "blockquote") return inner ? `\n\n${inner.split("\n").map((line) => `> ${line}`).join("\n")}\n\n` : "";
          if (tag === "li") return inner ? `\n- ${inner}` : "";
          if (tag === "ul" || tag === "ol") return inner ? `\n${inner}\n` : "";
          if (tag === "a") {
            const href = node.getAttribute("href");
            if (!href || !inner) return inner;
            const url = absoluteUrl(href);
            if (url === inner) return url;
            return `[${inner}](${url})`;
          }

          return children;
        }

        function looksLikeCodeLine(line) {
          const value = String(line || "").trim();
          return /^(import |from |def |class |if |elif |else:|for |while |try:|except |with |return\b|print\(|async |await |[a-zA-Z_][\w_]*\s*=|r\s*=\s*requests\.|requests\.|subprocess\.|open\(|os\.|sys\.|json=|headers=|payload=|curl\b|pip\b|npm\b|git\b|docker\b|python3?\b|crontab\b|mkdir\b|gbrain\b|which\b|find\b|[A-Z_]+\s*=)/.test(value) || /[:{}[\],]$/.test(value) && /[=:{}/]/.test(value);
        }

        function looksLikeYamlLine(line) {
          return /^\s*[A-Za-z0-9_.-]+:\s*(\||>|.*)?$/.test(line) || /^\s*-\s+/.test(line);
        }

        function normalizeLang(lang) {
          const value = String(lang || "").toLowerCase();
          if (value === "sh" || value === "shell") return "bash";
          if (value === "yml") return "yaml";
          if (value === "js") return "javascript";
          return value;
        }

        function rebuildLanguageBlocks(markdown) {
          const rawLines = String(markdown || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
          const output = [];
          let i = 0;

          while (i < rawLines.length) {
            const line = rawLines[i];

            if (LANG_MARKERS.has(line.toLowerCase()) && i + 1 < rawLines.length) {
              const lang = normalizeLang(line.toLowerCase());
              const codeLines = [];
              let j = i + 1;
              while (j < rawLines.length) {
                const next = rawLines[j];
                const nextLower = next.toLowerCase();
                if (LANG_MARKERS.has(nextLower)) break;
                const codeish = lang === "yaml" ? looksLikeYamlLine(next) : looksLikeCodeLine(next);
                if (!codeish && codeLines.length > 0 && next.length > 120 && /[.!?]$/.test(next)) break;
                if (!codeish && codeLines.length === 0 && next.length > 120 && /[.!?]$/.test(next)) break;
                codeLines.push(next);
                j += 1;
                if (codeLines.length > 80) break;
              }
              if (codeLines.length) {
                output.push(codeFence(codeLines.join("\n"), lang));
                i = j;
                continue;
              }
            }

            if (!isUiLine(line)) output.push(line);
            i += 1;
          }

          return output.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
        }

        function cleanMarkdown(markdown) {
          const rebuilt = rebuildLanguageBlocks(markdown);
          const lines = rebuilt.split(/\n+/).map((line) => line.trim()).filter((line) => line && !isUiLine(line));
          const output = [];
          const seen = new Set();
          let inFence = false;

          for (const line of lines) {
            if (line.startsWith("```")) {
              inFence = !inFence;
              output.push(line);
              continue;
            }
            if (!inFence) {
              const key = line.toLowerCase();
              if (seen.has(key) && line.length > 20) continue;
              seen.add(key);
            }
            output.push(line);
          }

          return output.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
        }

        function useful(markdown) {
          const value = normalizeSpaces(markdown.replace(/[`*_#>\[\]()\-]/g, " "));
          return value.length >= 40 && value.split(/\s+/).filter(Boolean).length >= 6;
        }

        function collectBlocks() {
          const root = document.querySelector("main") || document.body;
          if (!root) return [];
          const selectors = ["[data-testid='tweetText']", "div[lang]", "article", "[role='article']"];
          const blocks = [];
          for (const selector of selectors) {
            for (const element of root.querySelectorAll(selector)) {
              const markdown = cleanMarkdown(nodeToMarkdown(element));
              if (!useful(markdown)) continue;
              if (blocks.some((existing) => existing.includes(markdown) || markdown.includes(existing))) continue;
              blocks.push(markdown);
            }
          }
          return blocks.sort((a, b) => b.length - a.length).slice(0, 10);
        }

        // --- X redesign (November 2026): no data-testid attributes ---

        const POST_TEXT_LEGACY = '[data-testid="tweetText"], [data-testid="twitterArticleRichTextView"]';
        const EMBEDDED = '[data-slot="embedded-tweet-frame"]';
        const STATUS_PATH = /^(?:https?:\/\/(?:www\.)?(?:x|twitter)\.com)?\/(\w{1,15})\/status\/(\d+)\/?(?:[?#]|$)/;

        const isShown = (element) => element.getClientRects().length > 0;

        // Matches inside the post itself, not inside a post it quotes.
        function own(post, selector) {
          return Array.from(post.querySelectorAll(selector)).filter((element) => {
            const scope = element.parentElement.closest(`article, ${EMBEDDED}`);
            return !scope || scope === post || !post.contains(scope);
          });
        }

        function imageMarkdown(img) {
          const src = img.getAttribute("src") || "";
          if (!src || src.startsWith("data:")) return "";
          const alt = (img.getAttribute("alt") || "").replace(/\s+/g, " ").replace(/[[\]]/g, "").trim();
          return `![${alt}](${absoluteUrl(src)})`;
        }

        // nodeToMarkdown drops images, so turn emoji and pictures into text first.
        function richText(element) {
          const copy = element.cloneNode(true);
          copy.querySelectorAll("img").forEach((img) => {
            const emoji = /\/emoji\//.test(img.getAttribute("src") || "");
            img.replaceWith(document.createTextNode(emoji ? img.getAttribute("alt") || "" : `\n\n${imageMarkdown(img)}\n\n`));
          });
          return normalizeSpaces(nodeToMarkdown(copy));
        }

        function statusOf(post) {
          const hrefs = own(post, "a[href]").map((link) => link.getAttribute("href"));
          hrefs.push(post.parentElement?.closest("[data-href]")?.getAttribute("data-href"));
          for (const href of hrefs) {
            const match = String(href || "").match(STATUS_PATH);
            if (match) return { handle: match[1], id: match[2] };
          }
          return null;
        }

        // Post IDs encode the creation time.
        function dateFromId(id) {
          if (id.length < 15) return "";
          return new Date(Number(BigInt(id) >> 22n) + 1288834974657).toISOString().slice(0, 10);
        }

        function postHeader(post, status) {
          if (!status) return "";
          const profile = `/${status.handle}`.toLowerCase();
          const name = own(post, "a[href]")
            .filter((link) => link.getAttribute("href").toLowerCase() === profile)
            .map((link) => normalizeSpaces(link.textContent))
            .find((text) => text && !text.startsWith("@"));
          const author = name ? `**${name}** @${status.handle}` : `**@${status.handle}**`;
          const url = `https://x.com/${status.handle}/status/${status.id}`;
          return `${author} · [${dateFromId(status.id) || "link"}](${url})`;
        }

        function articleMarkdown(root) {
          const pick = (selector) => {
            const found = Array.from(root.querySelectorAll(selector));
            return found.find(isShown) || found[0];
          };
          const body = pick("[data-article-body-html]");
          if (!body) return "";
          const title = normalizeSpaces(pick('[data-article-part="title"]')?.textContent);
          return [title && `## ${title}`, richText(body)].filter(Boolean).join("\n\n");
        }

        function postMarkdown(post, quoted = false) {
          const parts = [];
          const textElement = own(post, 'div[dir="auto"][lang]')[0] || own(post, 'div[dir="auto"].whitespace-pre-wrap')[0];
          if (textElement) parts.push(richText(textElement));
          if (!quoted) parts.push(articleMarkdown(post));
          own(post, 'img[src*="/media/"]')
            .filter((img) => !img.closest("[data-article-part], [data-article-body-html]") && !textElement?.contains(img))
            .forEach((img) => parts.push(imageMarkdown(img)));
          if (!quoted) {
            const frame = post.querySelector(EMBEDDED);
            const inner = frame ? frame.querySelector("article") || frame : post.querySelector("article");
            const quote = inner ? postMarkdown(inner, true) : "";
            if (quote) parts.push(quote.split("\n").map((line) => `> ${line}`.trimEnd()).join("\n"));
          }
          const content = parts.filter(Boolean).join("\n\n");
          return content ? [postHeader(post, statusOf(post)), content].filter(Boolean).join("\n\n") : "";
        }

        // Posts in page order, and whether the end of the replies is on the page.
        // Empty on the old layout, which has its own code path.
        function collectNewPosts() {
          if (document.querySelector(POST_TEXT_LEGACY)) return { posts: [], end: false };
          let end = false;
          const root = document.querySelector("main") || document.body;
          let posts = Array.from(root.querySelectorAll("article"))
            .filter((post) => !post.parentElement.closest(`article, ${EMBEDDED}`));
          // On a post page, a heading in the list starts "Discover more".
          if (/\/status\/\d+/.test(location.pathname) && posts.length) {
            const list = posts.map((post) => post.closest("li")?.parentElement).find(Boolean);
            const items = list ? Array.from(list.children) : [];
            const first = items.findIndex((item) => item.querySelector("article"));
            const stop = items.findIndex((item, index) => index > first && !item.querySelector("article") && item.querySelector("h2"));
            end = stop !== -1;
            if (end) posts = posts.filter((post) => !items.slice(stop).some((item) => item.contains(post)));
          }
          const seen = new Set();
          const blocks = [];
          for (const post of posts) {
            const markdown = postMarkdown(post);
            const id = statusOf(post)?.id || markdown;
            if (!markdown || seen.has(id)) continue;
            seen.add(id);
            blocks.push({ id, markdown });
          }
          // A server-rendered long read may still sit outside its post.
          const body = document.querySelector("[data-article-body-html]");
          if (body && !Array.from(document.querySelectorAll("[data-article-body-html]")).some((element) => posts.some((post) => post.contains(element)))) {
            const markdown = articleMarkdown(document);
            if (markdown) blocks.unshift({ id: "article", markdown });
          }
          return { posts: blocks, end };
        }

        // --- Old layout (data-testid attributes), post page with replies ---
        // Nothing here may depend on visible labels: they change with the language of X.

        const LEGACY_POST = 'article[data-testid="tweet"]';

        function legacyPostMarkdown(post, link) {
          const [, handle, id] = link.getAttribute("href").match(STATUS_PATH);
          const quote = Array.from(post.querySelectorAll('div[role="link"]'))
            .find((element) => element.querySelector('[data-testid="User-Name"]'));
          const body = (root) => {
            const mine = (selector) => Array.from(root.querySelectorAll(selector))
              .filter((element) => root === quote || !quote?.contains(element));
            const text = mine('[data-testid="tweetText"]')[0];
            return [
              text && richText(text),
              ...mine('[data-testid="tweetPhoto"] img[src*="/media/"]').map(imageMarkdown)
            ].filter(Boolean).join("\n\n");
          };
          const url = `https://x.com/${handle}/status/${id}`;
          const parts = [body(post)];
          // X cut a long text here; the rest is not on the page.
          const more = Array.from(post.querySelectorAll('[data-testid="tweet-text-show-more-link"]'));
          if (more.some((element) => !quote?.contains(element))) parts.push(`[… полный текст](${url})`);
          if (quote) {
            const [name, quotedHandle] = userName(quote);
            const quoted = [name && `**${name}** ${quotedHandle}`.trim(), body(quote)].filter(Boolean).join("\n\n");
            parts.push(quoted.split("\n").map((line) => `> ${line}`.trimEnd()).join("\n"));
          }
          const content = parts.filter(Boolean).join("\n\n");
          if (!content) return "";
          const [name] = userName(post);
          const author = name ? `**${name}** @${handle}` : `**@${handle}**`;
          return `${author} · [${dateFromId(id) || "link"}](${url})\n\n${content}`;
        }

        // The block reads "Name@handle·4h".
        function userName(root) {
          const block = root.querySelector('[data-testid="User-Name"]')?.cloneNode(true);
          if (!block) return ["", ""];
          block.querySelectorAll("img").forEach((img) => img.replaceWith(img.getAttribute("alt") || ""));
          const handle = Array.from(block.querySelectorAll("span"))
            .map((span) => span.textContent.trim()).find((text) => /^@\w{1,15}$/.test(text)) || "";
          const text = block.textContent;
          return [normalizeSpaces(handle ? text.slice(0, text.lastIndexOf(handle)) : ""), handle];
        }

        function collectLegacyPosts() {
          const root = document.querySelector('[data-testid="primaryColumn"]') || document.querySelector("main") || document.body;
          const top = (element) => element.getBoundingClientRect().top;
          // A heading in the list starts "Discover more".
          const heading = Array.from(root.querySelectorAll('[data-testid="cellInnerDiv"]'))
            .filter((cell) => cell.querySelector("h2") && !cell.querySelector("article"))
            .sort((a, b) => top(a) - top(b))[0];
          const posts = Array.from(root.querySelectorAll(LEGACY_POST))
            .filter((post) => !heading || top(post) < top(heading))
            .sort((a, b) => top(a) - top(b))
            .map((post) => {
              // Ads have no time link, so they drop out here.
              const link = Array.from(post.querySelectorAll("a[href] time")).map((time) => time.closest("a"))
                .find((a) => STATUS_PATH.test(a.getAttribute("href")));
              return link && { id: link.getAttribute("href").match(STATUS_PATH)[2], markdown: legacyPostMarkdown(post, link) };
            })
            .filter((post) => post && post.markdown);
          return { posts, end: !!heading };
        }

        // X keeps only the posts near the screen in the page and loads replies on
        // scroll, so walk down the page, then put it back where it was.
        async function collectThread(collect) {
          const LIMIT_MS = 20000;
          const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const startY = window.scrollY;
          const started = Date.now();
          const found = new Map();
          let complete = false;
          let idle = 0;
          const notice = setTimeout(() => showPageToast("cpdown: собираю комментарии…", "success", LIMIT_MS + 5000), 700);
          try {
            if (startY > 0) {
              window.scrollTo({ top: 0, behavior: "instant" });
              await wait(400);
            }
            while (true) {
              const before = found.size;
              const { posts, end } = collect();
              posts.forEach((post) => { if (!found.has(post.id)) found.set(post.id, post.markdown); });
              if (end) { complete = true; break; }
              const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
              idle = atBottom && found.size === before ? idle + 1 : 0;
              if (idle >= 5) { complete = true; break; }
              if (Date.now() - started > LIMIT_MS) break;
              window.scrollBy({ top: window.innerHeight * 0.8, behavior: "instant" });
              await wait(400);
            }
          } finally {
            clearTimeout(notice);
            document.getElementById("cpdown-xcom-toast")?.remove();
            window.scrollTo({ top: startY, behavior: "instant" });
          }
          return { posts: Array.from(found, ([id, markdown]) => ({ id, markdown })), complete };
        }

        function joinPosts({ posts, complete }) {
          const focal = posts.findIndex((post) => post.id === location.pathname.match(/\/status\/(\d+)/)?.[1]);
          const replies = posts.length - focal - 1;
          const heading = `## Комментарии (${replies}${complete ? "" : ", загрузились не все"})`;
          return posts.map((post, index) => {
            if (index === 0) return post.markdown;
            return (focal !== -1 && index === focal + 1 ? `\n\n${heading}\n\n` : "\n\n---\n\n") + post.markdown;
          }).join("");
        }

        function collectPosts() {
          const isLegacy = !!document.querySelector(LEGACY_POST);
          const isArticle = !!document.querySelector('[data-testid="twitterArticleRichTextView"]');
          if (!/\/status\/\d+\/?$/.test(location.pathname) || (isLegacy && isArticle)) {
            return { posts: collectNewPosts().posts, complete: true };
          }
          // A second click while the page is scrolling waits for the first one.
          window.__cpdownXThread ||= collectThread(isLegacy ? collectLegacyPosts : collectNewPosts)
            .finally(() => { window.__cpdownXThread = null; });
          return window.__cpdownXThread;
        }

        function authorFromUrl() {
          const first = location.pathname.split("/").filter(Boolean)[0] || "";
          return first && !["home", "explore", "notifications", "messages", "i", "settings", "search"].includes(first) ? `@${first}` : "";
        }

        function showPageToast(message, type = "success", ms = 4500) {
          const id = "cpdown-xcom-toast";
          document.getElementById(id)?.remove();
          const isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
          const toast = document.createElement("div");
          toast.id = id;
          toast.textContent = message;
          const bg = type === "error"
            ? (isDark ? "#7f1d1d" : "#dc2626")
            : (isDark ? "#14532d" : "#16a34a");
          toast.style.cssText = [
            "position:fixed", "right:18px", "top:18px", "z-index:2147483647", "max-width:380px",
            "padding:12px 14px", "border-radius:10px", "font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif",
            "box-shadow:0 8px 30px rgba(0,0,0,.22)", `background:${bg}`, "color:#fff"
          ].join(";");
          document.documentElement.appendChild(toast);
          setTimeout(() => toast.remove(), ms);
        }

        function fallbackCopy(text) {
          const area = document.createElement("textarea");
          area.value = text;
          area.setAttribute("readonly", "");
          area.style.cssText = "position:fixed;left:-9999px;top:0";
          document.documentElement.appendChild(area);
          area.select();
          const ok = document.execCommand("copy");
          area.remove();
          if (!ok) throw new Error("execCommand copy failed");
        }

        async function copyMarkdown(text) {
          if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
          return fallbackCopy(text);
        }

        const collected = await collectPosts();
        const markdown = joinPosts(collected);
        if (extractOnly) return { markdown };

        const blocks = markdown ? collected.posts : collectBlocks();
        if (!blocks.length) {
          showPageToast("cpdown: на странице X.com не нашлось текста", "error");
          return { ok: false, error: "No text blocks found" };
        }

        const title = document.title || "X.com";
        const text = `# ${title}\n\n${markdown || blocks.join("\n\n")}`;
        const meta = { title, url: location.href, author: authorFromUrl() };

        return window.__cpdownWithSource(text, meta).then(copyMarkdown).then(() => {
          showPageToast(`cpdown: скопировано с X.com, блоков: ${blocks.length}`);
          return { ok: true, blockCount: blocks.length };
        }).catch((error) => {
          showPageToast(`cpdown: не удалось скопировать (${error.message})`, "error");
          return { ok: false, error: error.message };
        });
      }
    });
  }
})();
