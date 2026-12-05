# cpdown

> 📄 Copy webpages, YouTube subtitles, and X.com content as clean, LLM-ready Markdown.

**cpdown** is a lightweight browser extension for saving useful web content without the noise: articles, selected text, YouTube transcripts, and visible X.com / Twitter posts, threads, or article-like pages.

---

## ✨ Features

- 🧭 **Toolbar button** — click the extension icon or use the shortcut shown in cpdown settings
- 🎬 **YouTube subtitles** — copy the current video's transcript as Markdown
- 🖱️ **YouTube link right-click menu** — right-click a YouTube link → **Copy subtitles**
- ✕ **X.com / Twitter right-click menu** — right-click an X.com page → **Copy X.com Markdown**
- 🧼 **Readability / Defuddle** — extract clean article content from regular webpages
- 📋 **Copy to clipboard** — copy Markdown instantly
- 💾 **Save as `.md`** — download extracted content as a Markdown file where supported by the current flow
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
4. Select **Copy X.com Markdown**.
5. cpdown copies the extracted Markdown directly to the clipboard and shows a toast with the number of extracted blocks.

This flow reads the already-open browser page. It does **not** use the official X API and does **not** require any paid external API.

Current limitation: code-heavy X.com articles may not preserve perfect code indentation. The v1.6 extractor keeps the most readable baseline from the alpha tests, but further code-block fidelity improvements are deferred to a later version.

### Copy YouTube subtitles from the current video

1. Open a YouTube video.
2. Click the **cpdown** toolbar icon.
3. cpdown reads caption tracks from the already-open YouTube page and fetches the transcript there. It does not open or switch tabs.
4. A toast appears in the top-right corner with token count, **Copy**, and **Save .md**.

### Copy YouTube subtitles from a link

1. Right-click any YouTube link (`youtube.com` or `youtu.be`).
2. Select **Copy subtitles**.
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

### v1.15.0

- **YouTube:** simplified transcript extraction in the current tab, with direct caption-track requests and PoToken only as a fallback.
- **YouTube:** retained background extraction for links without switching the active tab; improved timeout and native transcript-panel fallback handling.
- **Reliability:** improved request validation and protection against stale results when navigating between videos.

### v1.14.0

- **Redesign:** compact Russian settings page with collapsible prompt editors and automatic saving.
- **Fix:** current-video YouTube extraction runs in the already-open tab. It fetches the caption track first and asks the player for a PoToken only if YouTube returns an empty response.
- **Fix:** YouTube link extraction keeps its temporary tab in the background; no tab switching is required.
- **Fix:** YouTube video ID parsing supports watch, Shorts, live, embed, and youtu.be URLs.
- **Change:** prompt templates, AI sites, and cleanup phrases now come from one shared configuration file.
- **Performance:** the 2.6 MB page parser is injected only when the user requests page copying.
- **Privacy:** removed full-page HTML logging.
- **Fix:** Defuddle uses one canonical storage key with migration from the old typo; the shortcut was changed and is displayed in settings.

### v1.13.2

- **Fix:** "Copy subtitles" still returned "YouTube returned empty subtitles" — YouTube gives captions only to a tab that is really shown, so when the background tab gets nothing the extension now shows the (muted) video tab for a few seconds and switches back
- **Fix:** "Unsafe attempt to load URL … youtube-main-world.js" errors on the extensions page — the script is now declared in the manifest instead of being injected with a script tag

### v1.13.1

- **Fix:** Right-click "Copy subtitles" failed with "YouTube returned empty subtitles" — the extension now waits for the player's caption token, signs the transcript request for signed-in users, and as a last resort reads the transcript panel from the page

### v1.13

- **New:** **Gemini** button in the Copy for AI menu (opens gemini.google.com). If you saved the AI site checkboxes before, enable Gemini on the options page

### v1.12

- **New:** Right-click menu **Copy selection for AI** — converts the selected text to Markdown and opens the Copy for AI menu right away
- **New:** Junk cleanup for regular pages — removes short lines starting with stop phrases ("Subscribe", "Related articles", "Comments", cookie notices…) and share-link lines; on/off switch and editable phrase list on the options page
- **Fix:** The YouTube subtitles menu handler no longer reacts to other cpdown menu items (no stray "No URL found" toast on X.com)

### v1.11

- **New:** **Copy for AI** on regular pages — the toolbar button / `Ctrl+Shift+T` now shows the cpdown toast with **Copy**, **Copy for AI** and **Save .md**
- **Fix:** Toolbar button on a YouTube video uses the same hidden-tab flow as the context menu (retries, timeout, visible errors)
- **Change:** Default templates say "material" instead of "video" so they fit articles too

### v1.10

- **New:** Copy for AI menu gets site buttons — **GPT**, **Claude**, **Qwen**, **DS** (DeepSeek) — that copy prompt + transcript and open the chat in a new tab; paste with `Ctrl+V`
- **New:** Options page checkboxes to choose which AI sites are shown

### v1.9

- **New:** **Copy for AI** button in the YouTube subtitles toast — choose a prompt template and copy prompt + transcript in one click
- **New:** Prompt templates editor on the options page (add, edit, delete, reset to defaults); templates sync via `chrome.storage.sync`
- **Default templates:** short summary, 5 key ideas, full article in Russian (keeps all facts), translation to Russian

### v1.8.1

- **Fix:** Right-click "Copy subtitles" copied only the video title — captions are now fetched via the Android player API when the web request returns empty, with the transcript panel API as a last resort
- **Fix:** Picks captions in the original audio language (auto-dubbed videos have several auto-generated tracks)
- **Fix:** Errors are shown in the page overlay with a "Copy log" button instead of failing silently
- **Fix:** Retry script injection when YouTube replaces the page in the background tab

### v1.7

- **New:** Dark theme support — all UI surfaces now follow system `prefers-color-scheme`
  - Sonner toast notifications on web pages respect system dark mode via `theme:"system"`
  - YouTube transcript toast overlay detects system theme dynamically
  - X.com context-menu toast uses adaptive colors (light/dark)
- **Change:** Extension version updated to `1.7`

### v1.6

- **New:** X.com / Twitter Markdown extraction
  - Adds a dedicated right-click menu item: **Copy X.com Markdown**
  - Extracts visible X.com posts, threads, and article-like pages from the open browser page
  - Copies extracted X.com Markdown directly to the clipboard
  - Shows a page toast with extraction status and extracted block count
  - Does not use the official X API or any paid external API
- **Architecture:** X.com extraction is isolated from the main toolbar flow
  - Regular webpage extraction remains handled by the existing Readability / Defuddle path
  - YouTube transcript extraction remains handled by the existing hidden-tab transcript path
  - X.com extraction is loaded through `background-wrapper.js` and `background-xcom.js`
- **Change:** Extension version updated to `1.6`
- **Known limitation:** Code-heavy X.com articles may still lose some code indentation or structure. The v1.6 implementation uses the most readable alpha baseline and leaves deeper code-block reconstruction for a future release.

### v1.5

- **Fix:** Toolbar YouTube extraction is now stable on first click
  - Uses the same hidden-tab extraction flow as the right-click menu
  - Avoids stale YouTube SPA state when switching videos inside the same tab
  - Prevents old video data from appearing after navigating to a new video
- **Fix:** Current YouTube tab no longer closes after toolbar extraction
- **Fix:** Removed duplicate context menu creation warning:
  - `Cannot create item with duplicate id cpdown-transcript`
- **New:** Transcript toasts now show estimated token count
- **New:** Toolbar and context-menu transcript toasts now share the same Sonner-style design
- **Change:** Context menu label shortened to **Copy subtitles**
- **Chore:** Removed non-extension docs from the repository
- **Chore:** Added `.gitignore` for local agent/analysis artifacts

### v1.4.6

- **New:** Right-click context menu for YouTube transcript extraction
  - Right-click any YouTube link → **Copy subtitles**
  - Video opens in a hidden tab, transcript is extracted, tab is closed
  - Toast with **Copy** / **Save .md** appears on the current page
  - Supports `youtube.com` and `youtu.be` links
- **Fix:** Version display in options page synced with manifest
- **Fix:** Typo `useDeffudle` → `useDefuddle`

### v1.4.5

- Added selection save button to toast
- Stabilized YouTube and options UI

---

## 📦 Current version

**v1.15.0**
