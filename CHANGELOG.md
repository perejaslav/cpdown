# Changelog

## v1.19.0

- **New:** on an X.com post page, the post is copied together with its replies. The page scrolls by itself (up to 20 seconds) and returns to where it was. Ads and "Discover more" are left out.
- **Fix:** when X.com was not in English, only the first post was copied.

## v1.18.2

- **Fix:** copying on a browser page no longer adds an entry to the extension's error list.

## v1.18.1

- **Fix:** errors are no longer silent. If Readability or Defuddle fails, a message appears on the page. On browser pages the extension icon shows "!", with the reason in its tooltip.

## v1.18.0

- **New:** the chat buttons in the "Для ИИ" menu put the text into the chat's message box. You still press send yourself. If a site does not accept the text, it is in the clipboard for Ctrl+V. Can be switched off.

## v1.17.0

- **New:** page address, author and date at the top of the copied text. Plain lines, Obsidian properties or off; tracking parameters are removed from the address.
- **New:** YouTube time marks about every 30 seconds, and chapters from the video description. Can be switched off.
- **Fix:** saving only the selected text works again: select text, copy the page, press "Сохранить выделение" in the toast.
- **Changed:** wrapping in ``` is off for new installs (updates keep the old behaviour). The outer fence is now longer than any fence inside, and saved files are never wrapped.
- **Changed:** context menus and errors are in Russian, like the rest of the interface.

## v1.16.0

- **New:** **GLM** button in the Copy for AI menu (opens chat.z.ai). If you changed the AI site list before, enable GLM on the options page.

## v1.15.1

- **Fix:** X.com's November 2026 redesign: the toolbar button and "Copy X.com Markdown" now copy posts, replies, quotes and long articles cleanly, without counters and broken links. The old layout keeps working as before.
- **Fix:** with the toast switched off, the toolbar button copies to the clipboard right away instead of doing nothing.
- **Fix:** YouTube's new transcript panel is closed after reading, and lines left in a hidden panel are no longer mistaken for the current transcript.

## v1.15.0

- **YouTube:** simplified transcript extraction in the current tab, with direct caption-track requests and PoToken only as a fallback.
- **YouTube:** retained background extraction for links without switching the active tab; improved timeout and native transcript-panel fallback handling.
- **Reliability:** improved request validation and protection against stale results when navigating between videos.

## v1.14.0

- **Redesign:** compact Russian settings page with collapsible prompt editors and automatic saving.
- **Fix:** current-video YouTube extraction runs in the already-open tab. It fetches the caption track first and asks the player for a PoToken only if YouTube returns an empty response.
- **Fix:** YouTube link extraction keeps its temporary tab in the background; no tab switching is required.
- **Fix:** YouTube video ID parsing supports watch, Shorts, live, embed, and youtu.be URLs.
- **Change:** prompt templates, AI sites, and cleanup phrases now come from one shared configuration file.
- **Performance:** the 2.6 MB page parser is injected only when the user requests page copying.
- **Privacy:** removed full-page HTML logging.
- **Fix:** Defuddle uses one canonical storage key with migration from the old typo; the shortcut was changed and is displayed in settings.

## v1.13.2

- **Fix:** "Copy subtitles" still returned "YouTube returned empty subtitles" — YouTube gives captions only to a tab that is really shown, so when the background tab gets nothing the extension now shows the (muted) video tab for a few seconds and switches back
- **Fix:** "Unsafe attempt to load URL … youtube-main-world.js" errors on the extensions page — the script is now declared in the manifest instead of being injected with a script tag

## v1.13.1

- **Fix:** Right-click "Copy subtitles" failed with "YouTube returned empty subtitles" — the extension now waits for the player's caption token, signs the transcript request for signed-in users, and as a last resort reads the transcript panel from the page

## v1.13

- **New:** **Gemini** button in the Copy for AI menu (opens gemini.google.com). If you saved the AI site checkboxes before, enable Gemini on the options page

## v1.12

- **New:** Right-click menu **Copy selection for AI** — converts the selected text to Markdown and opens the Copy for AI menu right away
- **New:** Junk cleanup for regular pages — removes short lines starting with stop phrases ("Subscribe", "Related articles", "Comments", cookie notices…) and share-link lines; on/off switch and editable phrase list on the options page
- **Fix:** The YouTube subtitles menu handler no longer reacts to other cpdown menu items (no stray "No URL found" toast on X.com)

## v1.11

- **New:** **Copy for AI** on regular pages — the toolbar button / `Ctrl+Shift+T` now shows the cpdown toast with **Copy**, **Copy for AI** and **Save .md**
- **Fix:** Toolbar button on a YouTube video uses the same hidden-tab flow as the context menu (retries, timeout, visible errors)
- **Change:** Default templates say "material" instead of "video" so they fit articles too

## v1.10

- **New:** Copy for AI menu gets site buttons — **GPT**, **Claude**, **Qwen**, **DS** (DeepSeek) — that copy prompt + transcript and open the chat in a new tab; paste with `Ctrl+V`
- **New:** Options page checkboxes to choose which AI sites are shown

## v1.9

- **New:** **Copy for AI** button in the YouTube subtitles toast — choose a prompt template and copy prompt + transcript in one click
- **New:** Prompt templates editor on the options page (add, edit, delete, reset to defaults); templates sync via `chrome.storage.sync`
- **Default templates:** short summary, 5 key ideas, full article in Russian (keeps all facts), translation to Russian

## v1.8.1

- **Fix:** Right-click "Copy subtitles" copied only the video title — captions are now fetched via the Android player API when the web request returns empty, with the transcript panel API as a last resort
- **Fix:** Picks captions in the original audio language (auto-dubbed videos have several auto-generated tracks)
- **Fix:** Errors are shown in the page overlay with a "Copy log" button instead of failing silently
- **Fix:** Retry script injection when YouTube replaces the page in the background tab

## v1.7

- **New:** Dark theme support — all UI surfaces now follow system `prefers-color-scheme`
  - Sonner toast notifications on web pages respect system dark mode via `theme:"system"`
  - YouTube transcript toast overlay detects system theme dynamically
  - X.com context-menu toast uses adaptive colors (light/dark)
- **Change:** Extension version updated to `1.7`

## v1.6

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

## v1.5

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

## v1.4.6

- **New:** Right-click context menu for YouTube transcript extraction
  - Right-click any YouTube link → **Copy subtitles**
  - Video opens in a hidden tab, transcript is extracted, tab is closed
  - Toast with **Copy** / **Save .md** appears on the current page
  - Supports `youtube.com` and `youtu.be` links
- **Fix:** Version display in options page synced with manifest
- **Fix:** Typo `useDeffudle` → `useDefuddle`

## v1.4.5

- Added selection save button to toast
- Stabilized YouTube and options UI
