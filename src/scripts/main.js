// Feature-detect native Popover API; load polyfill only when missing
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('@oddbird/popover-polyfill');
}

const STORAGE_KEY = 'color-scheme';
const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

function getResolvedScheme() {
  const content = colorSchemeMeta?.getAttribute('content') ?? 'light dark';
  if (content === 'dark' || content === 'light') return content;
  return darkMedia.matches ? 'dark' : 'light';
}

function applyScheme(storedValue) {
  if (!colorSchemeMeta) return;
  colorSchemeMeta.setAttribute(
    'content',
    storedValue === 'light' || storedValue === 'dark' ? storedValue : 'light dark'
  );
}

// Theme toggle following modern 2-state (System vs Override) contract
const themeToggleBtn = document.getElementById('theme-toggle');
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const currentRendered = getResolvedScheme();
    const target = currentRendered === 'dark' ? 'light' : 'dark';
    const systemPref = darkMedia.matches ? 'dark' : 'light';

    try {
      if (target === systemPref) {
        localStorage.removeItem(STORAGE_KEY);
        applyScheme(null);
      } else {
        localStorage.setItem(STORAGE_KEY, target);
        applyScheme(target);
      }
    } catch {
      // Storage blocked: still apply in-memory scheme for this session
      applyScheme(target === systemPref ? null : target);
    }
  });
}

// Sync override across tabs without retroactively clearing stored user choices
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) {
    applyScheme(event.newValue);
  }
});

// Responsive site navigation (measures inline fit via ResizeObserver)
const header = document.querySelector('.site-header');
const headerInner = document.querySelector('.header-inner');
const siteMenu = document.getElementById('site-menu');

if (header && headerInner && siteMenu) {
  let lastCollapsedWidth = 0;

  const updateNavLayout = () => {
    const wasWide = header.classList.contains('is-wide');
    const currentWidth = header.getBoundingClientRect().width;

    if (!wasWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = !wasWide && siteMenu.matches(':popover-open');
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    siteMenu.removeAttribute('popover');

    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

    if (!fitsInline) {
      header.classList.remove('is-wide');
      siteMenu.setAttribute('popover', 'auto');
      lastCollapsedWidth = currentWidth;
      if (wasOpen) {
        siteMenu.showPopover?.();
      }
    } else {
      lastCollapsedWidth = 0;
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  };

  // Close narrow popover when user clicks an anchor link inside it
  siteMenu.addEventListener('click', (event) => {
    if (
      !header.classList.contains('is-wide') &&
      event.target.closest('a') &&
      siteMenu.matches(':popover-open')
    ) {
      siteMenu.hidePopover?.();
    }
  });

  const resizeObserver = new ResizeObserver(updateNavLayout);
  resizeObserver.observe(header);
  resizeObserver.observe(siteMenu);
  updateNavLayout();
}

// Accordion Expand All / Collapse All (Invoker Commands + click fallback)
function handleToggleAll(button, accordion) {
  const expand = button.getAttribute('aria-expanded') !== 'true';
  for (const details of accordion.querySelectorAll(':scope > details')) {
    details.open = expand;
  }
}

document.addEventListener(
  'command',
  (event) => {
    if (event.command === '--toggle-all' && event.source && event.target) {
      handleToggleAll(event.source, event.target);
    }
    if (event.command?.startsWith('--copy') && event.source && event.target) {
      copyText(event.source, event.target);
    }
  },
  true
);

if (!('CommandEvent' in window)) {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const toggleBtn = event.target.closest('button[command="--toggle-all"]');
    if (toggleBtn) {
      const target = document.getElementById(toggleBtn.getAttribute('commandfor'));
      if (target) handleToggleAll(toggleBtn, target);
      return;
    }

    const copyBtn = event.target.closest('button[command^="--copy"]');
    if (copyBtn) {
      const target = document.getElementById(copyBtn.getAttribute('commandfor'));
      if (target) copyText(copyBtn, target);
    }
  });
}

document.addEventListener(
  'toggle',
  (event) => {
    if (!event.target.matches('.accordion > details')) return;
    const accordion = event.target.parentElement;
    const toggleBtn = document.querySelector(`[command="--toggle-all"][commandfor="${CSS.escape(accordion.id)}"]`);
    if (!toggleBtn) return;

    const items = accordion.querySelectorAll(':scope > details');
    const allOpen = Array.prototype.every.call(items, (d) => d.open);
    toggleBtn.setAttribute('aria-expanded', String(allOpen));
  },
  { capture: true }
);

// Copy button using Async Clipboard API + legacy fallback + VoiceOver dedupe
const copyTimers = new WeakMap();
let lastAnnouncement = '';

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

function reportCopy(button, ok) {
  const tip = button.nextElementSibling;
  if (!tip) return;
  clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastAnnouncement) {
    message += '\u00A0';
  }
  lastAnnouncement = message;

  tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    tip.textContent = message;
  });

  copyTimers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      tip.textContent = '';
    }, 2000)
  );
}

async function copyText(button, target) {
  const text = target.matches('input, textarea')
    ? target.value
    : target.innerText.trim();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    reportCopy(button, legacyCopy(text));
  }
}
