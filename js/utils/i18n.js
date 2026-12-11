// ==========================================================================
// TOUR PENUJAK — Bilingual i18n Utility (ID / EN)
// ==========================================================================

import id from '../translations/id.js';
import en from '../translations/en.js';

const dictionaries = { id, en };
const STORAGE_KEY = 'tour_penujak_lang';

export function getCurrentLang() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'en' ? 'en' : 'id';
}

export function setLang(lang) {
  const validLang = lang === 'en' ? 'en' : 'id';
  localStorage.setItem(STORAGE_KEY, validLang);
  applyTranslations(validLang);
  document.dispatchEvent(new CustomEvent('langChanged', { detail: { lang: validLang } }));
}

export function t(keyPath, lang = getCurrentLang()) {
  const keys = keyPath.split('.');
  let value = dictionaries[lang] || dictionaries.id;
  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      return keyPath;
    }
  }
  return value;
}

export function applyTranslations(lang = getCurrentLang()) {
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const translated = t(key, lang);
    if (translated !== key) {
      if (el.hasAttribute('data-i18n-html')) {
        el.innerHTML = translated;
      } else {
        el.textContent = translated;
      }
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    const translated = t(key, lang);
    if (translated !== key) {
      el.setAttribute('placeholder', translated);
    }
  });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}

