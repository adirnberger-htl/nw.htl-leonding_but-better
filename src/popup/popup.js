(() => {
  'use strict';

  const DEFAULTS = {
    enabled: true,
    theme: 'system',
    width: 'default',
    pdfPreview: true,
  };

  const toggleEnabled = document.getElementById('toggle-enabled');
  const togglePdf = document.getElementById('toggle-pdf');
  const controls = document.getElementById('controls');
  const themeButtons = Array.from(document.querySelectorAll('[data-theme]'));
  const widthButtons = Array.from(document.querySelectorAll('[data-width]'));

  let state = { ...DEFAULTS };

  function render() {
    toggleEnabled.checked = Boolean(state.enabled);
    togglePdf.checked = Boolean(state.pdfPreview);
    controls.classList.toggle('disabled', !state.enabled);

    themeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === state.theme);
    });
    widthButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.width === state.width);
    });
  }

  function persist(partial) {
    state = { ...state, ...partial };
    render();
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(state);
    }
  }

  toggleEnabled.addEventListener('change', () => persist({ enabled: toggleEnabled.checked }));
  togglePdf.addEventListener('change', () => persist({ pdfPreview: togglePdf.checked }));

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => persist({ theme: btn.dataset.theme }));
  });

  widthButtons.forEach((btn) => {
    btn.addEventListener('click', () => persist({ width: btn.dataset.width }));
  });

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEFAULTS, (stored) => {
      state = { ...DEFAULTS, ...stored };
      render();
    });
  } else {
    render();
  }
})();
