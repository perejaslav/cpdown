// Puts the prepared text into the chat box of an AI site. It never sends the message.
// Injected by background-ai.js only into a chat tab that cpdown has just opened.
window.__cpdownPasteIntoChat = async function (text, selector) {
  var debug = ['host: ' + location.hostname, 'path: ' + location.pathname];
  var wait = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };

  function usable(node) {
    var rect = node.getBoundingClientRect();
    return rect.width > 150 && rect.height > 10 && !node.disabled && !node.readOnly &&
      getComputedStyle(node).visibility !== 'hidden';
  }

  // The site's own selector first; if the markup changed, the lowest wide text field.
  function findBox() {
    var known = selector ? Array.from(document.querySelectorAll(selector)).filter(usable) : [];
    if (known.length) return known[0];
    return Array.from(document.querySelectorAll('textarea, [contenteditable="true"]')).filter(usable)
      .sort(function (a, b) { return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom; })[0] || null;
  }

  // Sites draw a placeholder box first and replace it, so wait until it stays the same.
  async function waitForBox() {
    var last = null, stable = 0;
    for (var i = 0; i < 60; i++) {
      var box = findBox();
      stable = box && box === last ? stable + 1 : 0;
      last = box;
      if (stable >= 4) return box;
      await wait(250);
    }
    return null;
  }

  function fillTextarea(box) {
    // The native setter makes React notice the change; a saved draft is kept.
    var setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(box, (box.value.trim() ? box.value + '\n\n' : '') + text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.setSelectionRange(box.value.length, box.value.length);
  }

  function fillEditor(box) {
    var range = document.createRange();
    range.selectNodeContents(box);
    range.collapse(false);
    var selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    var data = new DataTransfer();
    data.setData('text/plain', text);
    var event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    // A cancelled event means that the editor took the text. A long text may become
    // an attachment, so an empty box is not an error here.
    if (!box.dispatchEvent(event)) return true;
    return document.execCommand('insertText', false, text);
  }

  for (var attempt = 1; attempt <= 2; attempt++) {
    var box = await waitForBox();
    if (!box) { debug.push('no text box'); break; }
    debug.push('box: ' + box.tagName.toLowerCase() + (box.id ? '#' + box.id : '') + ' .' + box.className);
    box.focus();
    var isTextarea = box.tagName === 'TEXTAREA';
    var accepted = true;
    if (isTextarea) fillTextarea(box); else accepted = fillEditor(box);
    await wait(700);
    // The page may still be starting and throw the box or its value away
    if (accepted && box.isConnected && (!isTextarea || box.value)) return { ok: true };
    debug.push('attempt ' + attempt + ': accepted=' + accepted + ', connected=' + box.isConnected);
    if (!accepted) break;
  }
  return { ok: false, debug: debug };
};
