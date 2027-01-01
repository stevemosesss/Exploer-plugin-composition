(() => {
  const MARK_CLASS = 'kw-highlight-mark';
  const SKIP_SELECTOR = [
    'script', 'style', 'noscript', 'textarea', 'input', 'select', 'option',
    '[contenteditable="true"]', 'svg', `.${MARK_CLASS}`
  ].join(', ');

  let keywords = [];
  let ignoreCase = true;
  let debounceTimer = null;

  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyHighlights, 300);
  });

  function parseKeywords(raw) {
    return String(raw || '')
      .split(/[\n\r,，;；、]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // 把上一次插入的 <mark> 还原成纯文本，避免反复包裹污染 DOM
  function clearHighlights() {
    document.querySelectorAll(`mark.${MARK_CLASS}`).forEach((mark) => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });
  }

  function highlightTextNode(node) {
    const text = node.nodeValue;
    if (!text || keywords.length === 0) return;

    const haystack = ignoreCase ? text.toLowerCase() : text;
    const needles = keywords.map((k) => (ignoreCase ? k.toLowerCase() : k));
    const ranges = [];

    for (const needle of needles) {
      let from = 0;
      while (from < haystack.length) {
        const idx = haystack.indexOf(needle, from);
        if (idx === -1) break;
        ranges.push([idx, idx + needle.length]);
        from = idx + needle.length;
      }
    }
    if (ranges.length === 0) return;

    // 合并重叠区间，保证替换后字符位置不错乱
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const [start, end] of ranges) {
      const last = merged[merged.length - 1];
      if (last && start <= last[1]) last[1] = Math.max(last[1], end);
      else merged.push([start, end]);
    }

    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const [start, end] of merged) {
      if (start > cursor) fragment.appendChild(document.createTextNode(text.slice(cursor, start)));
      const mark = document.createElement('mark');
      mark.className = MARK_CLASS;
      mark.textContent = text.slice(start, end);
      fragment.appendChild(mark);
      cursor = end;
    }
    if (cursor < text.length) fragment.appendChild(document.createTextNode(text.slice(cursor)));

    node.parentNode.replaceChild(fragment, node);
  }

  function applyHighlights() {
    // 改造 DOM 期间先断开监听，避免自己的修改再次触发 MutationObserver
    observer.disconnect();
    try {
      clearHighlights();
      if (keywords.length === 0 || !document.body) return;

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const parent = node.parentElement;
          if (!parent || parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      textNodes.forEach(highlightTextNode);
    } finally {
      if (document.body) {
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true
        });
      }
    }
  }

  chrome.storage.sync.get({ keywords: '', ignoreCase: true }, (data) => {
    keywords = parseKeywords(data.keywords);
    ignoreCase = data.ignoreCase;
    applyHighlights();
  });

  // 任意标签页的 popup 修改配置后，所有页面的 content script 都会收到通知
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    if (changes.keywords) keywords = parseKeywords(changes.keywords.newValue);
    if (changes.ignoreCase) ignoreCase = changes.ignoreCase.newValue;
    applyHighlights();
  });
})();
