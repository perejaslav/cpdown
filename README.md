# cpdown

> 📄 Copy webpages, YouTube subtitles, and X.com content as clean, LLM-ready Markdown.

**cpdown** is a lightweight browser extension for saving useful web content without the noise: articles, selected text, YouTube transcripts, and visible X.com / Twitter posts, threads, or article-like pages.

---

## ✨ Features

- 🧭 **Toolbar button** — click the extension icon or use the shortcut shown in cpdown settings
- 🎬 **YouTube subtitles** — copy the current video's transcript as Markdown
- 🖱️ **YouTube link right-click menu** — right-click a YouTube link → **Скопировать субтитры** (Copy subtitles)
- ✕ **X.com / Twitter right-click menu** — right-click an X.com page → **Скопировать X.com в Markdown** (Copy X.com Markdown)
- 🧼 **Readability / Defuddle** — extract clean article content from regular webpages
- 📋 **Copy to clipboard** — copy Markdown instantly
- 💾 **Save as `.md`** — download extracted content as a Markdown file where supported by the current flow
- 🔗 **Source header** — page address, author and date; plain text or Obsidian properties
- ⏱️ **YouTube time marks and chapters** — a time mark about every 30 seconds, chapters from the description
- 🤖 **Send to AI** — pick a prompt and a chat; the text is placed in the message box, you press send
- 🔢 **Token count** — transcript toasts show estimated token count
- ✅ **Unified toast UI** — toolbar and context-menu flows use matching toast-style feedback

---

## 🚀 Usage

### Copy the current webpage

1. Open any regular webpage.
2. Click the **cpdown** toolbar icon or use the shortcut shown in cpdown settings.
3. Use the toast buttons:
   - **Copy** — copy Markdown to clipboard
   - **Save .md** — save Markdown as a file

### Copy X.com / Twitter content

1. Open an X.com / Twitter post, thread, or article-like page.
2. Wait until the content is visible on the page.
3. Right-click anywhere on the page.
4. Select **Скопировать X.com в Markdown**.
5. cpdown copies the extracted Markdown directly to the clipboard and shows a toast with the number of extracted blocks.

This flow reads the already-open browser page. It does **not** use the official X API and does **not** require any paid external API.

On a post page, replies are copied too: the page scrolls by itself for up to 20 seconds. Collapsed branches ("Show replies") are not opened, so open them first if you need them.

Current limitation: code-heavy X.com articles may not preserve perfect code indentation. The v1.6 extractor keeps the most readable baseline from the alpha tests, but further code-block fidelity improvements are deferred to a later version.

### Copy YouTube subtitles from the current video

1. Open a YouTube video.
2. Click the **cpdown** toolbar icon.
3. cpdown reads caption tracks from the already-open YouTube page and fetches the transcript there. It does not open or switch tabs.
4. A toast appears in the top-right corner with token count, **Copy**, and **Save .md**.

### Copy YouTube subtitles from a link

1. Right-click any YouTube link (`youtube.com` or `youtu.be`).
2. Select **Скопировать субтитры** (Copy subtitles).
3. If the target video is not already open, cpdown uses a temporary background tab for this link-only flow. It stays in the background and closes after extraction.

---

## 🔐 Permissions

- `activeTab` — access the current active tab
- `clipboardWrite` — copy Markdown to clipboard
- `contextMenus` — show the YouTube and X.com right-click menu items
- `scripting` — inject extraction scripts when needed
- `storage` — store user preferences
- `<all_urls>` — allow extraction from webpages already open in the browser

---

## 🛠️ Install for testing

The repository currently contains the unpacked extension files. It does not include `package.json`, a lockfile, or a reproducible build script, so `npm install` / `npm run build` are not available.

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. After changing extension files, click **Reload** on the cpdown card.

---

## 🧾 Changelog

See [CHANGELOG.md](CHANGELOG.md).

---

## 📦 Current version

**v1.18.2**
