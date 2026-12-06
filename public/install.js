/*!
 * StudyFlow install helper.
 * Shared by the root app (/) and the studio dashboard (/studio/) so the
 * install prompt, download button and help dialog live in one place.
 *
 * Markup contract:
 *   [data-install]         button that starts the install / opens the help dialog
 *   [data-install-status]  text element describing the install state
 *   [data-install-header]  button hidden once StudyFlow is installed
 *   [data-pop]             any button or link that should pop when pressed
 */
(function () {
  var PROMPT_EVENT = 'studyflow:install-available';
  var INSTALLED_EVENT = 'studyflow:installed';
  var HELP_ID = 'studyflow-install-help';
  var STYLE_ID = 'studyflow-install-styles';
  var promptEvent = null;

  /* The pop is animation-based, so it overrides the existing active:scale-*
     utilities while it runs instead of competing with them. */
  /* Only attribute hooks: markup can be re-classed, re-ided or have its
     handlers rewritten without the pop silently disappearing. */
  var POP_SELECTOR = ['[data-install]', '[data-pop]'].join(', ');

  var POP_RUN = ':is(' + POP_SELECTOR + ').sf-pop-run';

  var POP_CSS = [
    '@keyframes studyflow-pop {',
    '  0% { transform: scale(1); }',
    '  40% { transform: scale(0.93); }',
    '  70% { transform: scale(1.05); }',
    '  100% { transform: scale(1); }',
    '}',
    POP_RUN + ' { animation: studyflow-pop .4s cubic-bezier(.34, 1.56, .64, 1); }',
    '[data-install] {',
    '  transform-origin: center;',
    '  transition: transform .18s cubic-bezier(.34, 1.56, .64, 1), box-shadow .18s ease;',
    '  will-change: transform;',
    '}',
    '[data-install]:hover { transform: translateY(-1px) scale(1.03); }',
    '@media (prefers-reduced-motion: reduce) {',
    '  [data-install]:hover { transform: none; }',
    '  ' + POP_RUN + ' { animation: none; }',
    '}',
  ].join('\n');

  function isInstalled() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function each(selector, fn) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), fn);
  }

  function statusText() {
    return isInstalled()
      ? 'Installed on this device — StudyFlow opens without a browser and works offline.'
      : 'Add StudyFlow to your desktop or home screen and use it without internet.';
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = POP_CSS;
    document.head.appendChild(style);
  }

  function pop(button) {
    if (!button || !button.classList) return;
    button.classList.remove('sf-pop-run');
    void button.offsetWidth;
    button.classList.add('sf-pop-run');
  }

  function refresh() {
    each('[data-install-status]', function (el) {
      el.textContent = statusText();
    });
    each('[data-install-header]', function (el) {
      el.classList.toggle('hidden', isInstalled());
    });
  }

  function buildHelp() {
    var existing = document.getElementById(HELP_ID);
    if (existing) return existing;

    var dialog = document.createElement('div');
    dialog.id = HELP_ID;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', HELP_ID + '-title');
    dialog.className =
      'fixed inset-0 z-[90] items-center justify-center bg-slate-900/50 p-4 dark:bg-black/60';
    dialog.style.display = 'none';
    dialog.innerHTML = [
      '<div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-800 sm:p-6">',
      '  <div class="flex items-start justify-between gap-3">',
      '    <div>',
      '      <p class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Download app</p>',
      '      <h2 id="' + HELP_ID + '-title" class="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">Install StudyFlow</h2>',
      '    </div>',
      '    <button type="button" data-install-close class="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-700" aria-label="Close">',
      '      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>',
      '    </button>',
      '  </div>',
      '  <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Install it once and it opens from your desktop or home screen with no internet.</p>',
      '  <ul class="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">',
      '    <li><span class="font-bold text-slate-900 dark:text-white">Windows · Chrome or Edge</span><br>Click the install icon in the address bar, or open the browser menu and choose “Install StudyFlow”.</li>',
      '    <li><span class="font-bold text-slate-900 dark:text-white">Android · Chrome</span><br>Open the ⋮ menu and choose “Install app” or “Add to Home screen”.</li>',
      '    <li><span class="font-bold text-slate-900 dark:text-white">iPhone / iPad · Safari</span><br>Tap Share, then “Add to Home Screen”, then “Add”.</li>',
      '  </ul>',
      '  <button type="button" data-install-close class="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700 active:scale-95">Got it</button>',
      '</div>',
    ].join('');

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog || event.target.closest('[data-install-close]')) closeHelp();
    });

    document.body.appendChild(dialog);
    return dialog;
  }

  function onKey(event) {
    if (event.key === 'Escape') closeHelp();
  }

  function openHelp() {
    buildHelp().style.display = 'flex';
    document.addEventListener('keydown', onKey);
  }

  function closeHelp() {
    var dialog = document.getElementById(HELP_ID);
    if (dialog) dialog.style.display = 'none';
    document.removeEventListener('keydown', onKey);
  }

  function rememberInstalled() {
    each('[data-install-status]', function (el) {
      el.textContent = 'StudyFlow is already installed on this device.';
    });
    window.setTimeout(refresh, 3200);
  }

  function prompt() {
    if (promptEvent) {
      var event = promptEvent;
      promptEvent = null;
      try {
        event.prompt();
        event.userChoice
          .then(function (choice) {
            if (choice.outcome === 'accepted') {
              window.dispatchEvent(new CustomEvent(INSTALLED_EVENT));
            }
            refresh();
          })
          .catch(function () {
            /* the install prompt is gone (already used or unsupported) */
            openHelp();
          });
        return;
      } catch (e) {
        /* the browser refused the prompt: show the manual steps instead of
           leaving the button doing nothing */
      }
    }
    if (isInstalled()) {
      rememberInstalled();
      return;
    }
    openHelp();
  }

  function wire() {
    ensureStyles();
    refresh();

    document.addEventListener('click', function (event) {
      var button = event.target.closest(POP_SELECTOR);
      if (!button) return;
      pop(button);
      if (button.closest('[data-install]')) {
        event.preventDefault();
        prompt();
      }
    });

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      promptEvent = event;
      window.dispatchEvent(new CustomEvent(PROMPT_EVENT));
    });

    window.addEventListener('appinstalled', function () {
      promptEvent = null;
      refresh();
      window.dispatchEvent(new CustomEvent(INSTALLED_EVENT));
    });

    var mode = window.matchMedia('(display-mode: standalone)');
    if (mode.addEventListener) mode.addEventListener('change', refresh);
  }

  window.StudyFlowInstall = {
    isInstalled: isInstalled,
    prompt: prompt,
    openHelp: openHelp,
    closeHelp: closeHelp,
    refresh: refresh,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
