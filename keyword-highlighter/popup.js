const input = document.getElementById('keywords');
const ignoreCase = document.getElementById('ignoreCase');
const status = document.getElementById('status');
const clearBtn = document.getElementById('clear');
let timer = null;

function save() {
  chrome.storage.sync.set({ keywords: input.value, ignoreCase: ignoreCase.checked }, () => {
    status.textContent = '已保存，所有已打开页面同步生效';
  });
}

function scheduleSave() {
  clearTimeout(timer);
  status.textContent = '输入中…';
  timer = setTimeout(save, 250);
}

chrome.storage.sync.get({ keywords: '', ignoreCase: true }, (data) => {
  input.value = data.keywords;
  ignoreCase.checked = data.ignoreCase;
});

input.addEventListener('input', scheduleSave);
ignoreCase.addEventListener('change', save);
clearBtn.addEventListener('click', () => {
  input.value = '';
  save();
});
