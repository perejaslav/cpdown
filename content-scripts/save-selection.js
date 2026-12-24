(() => {
  if (window.__cpdownSaveSelectionLoaded) return;
  window.__cpdownSaveSelectionLoaded = true;

  function textContent(node) {
    return (node.textContent || "").replace(/\s+/g, " ").trim();
  }

  function childrenToMarkdown(node) {
    return Array.from(node.childNodes).map(nodeToMarkdown).join("");
  }

  function nodeToMarkdown(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const tag = node.tagName.toLowerCase();
    const inner = childrenToMarkdown(node);

    switch (tag) {
      case "h1": return `\n# ${textContent(node)}\n\n`;
      case "h2": return `\n## ${textContent(node)}\n\n`;
      case "h3": return `\n### ${textContent(node)}\n\n`;
      case "h4": return `\n#### ${textContent(node)}\n\n`;
      case "h5": return `\n##### ${textContent(node)}\n\n`;
      case "h6": return `\n###### ${textContent(node)}\n\n`;
      case "p": return `\n${inner.trim()}\n\n`;
      case "br": return "\n";
      case "strong":
      case "b": return inner.trim() ? `**${inner.trim()}**` : "";
      case "em":
      case "i": return inner.trim() ? `*${inner.trim()}*` : "";
      case "code": return `\`${(node.textContent || "").replace(/`/g, "\\`")}\``;
      case "pre": return `\n\n\`\`\`\n${node.textContent || ""}\n\`\`\`\n\n`;
      case "blockquote": return `\n${inner.trim().split("\n").map(line => `> ${line}`).join("\n")}\n\n`;
      case "a": {
        const href = node.getAttribute("href");
        return href ? `[${inner.trim() || href}](${new URL(href, location.href).href})` : inner;
      }
      case "li": return `- ${inner.trim()}\n`;
      case "ul":
      case "ol": return `\n${inner}\n`;
      case "img": {
        const src = node.getAttribute("src");
        const alt = node.getAttribute("alt") || "";
        return src ? `![${alt}](${new URL(src, location.href).href})` : "";
      }
      case "script":
      case "style":
      case "noscript": return "";
      default: return inner;
    }
  }

  function htmlToMarkdown(html, fallbackText) {
    const template = document.createElement("template");
    template.innerHTML = html || "";
    const md = childrenToMarkdown(template.content).replace(/\n{3,}/g, "\n\n").trim();
    return md || (fallbackText || "").trim();
  }

  // Used by the selection context menu (background.js)
  window.__cpdownSelectionToMarkdown = function () {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return "";
    const container = document.createElement("div");
    for (let i = 0; i < selection.rangeCount; i++) {
      container.appendChild(selection.getRangeAt(i).cloneContents());
    }
    return htmlToMarkdown(container.innerHTML, selection.toString());
  };

  // Text selected during a page copy: toast-overlay.js offers to save it separately.
  // This runs before content.js finishes parsing and shows the toast.
  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "COPY_TEXT") return;
    const selection = message.selection;
    window.__cpdownPendingSelection = selection && (selection.text || "").trim()
      ? htmlToMarkdown(selection.html, selection.text)
      : "";
  });
})();
