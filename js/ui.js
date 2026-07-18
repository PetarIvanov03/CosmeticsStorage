// Shared UI helpers: loading overlay, toasts, offline banner, modal open/close.
const UI = (() => {
  let loadingCount = 0;
  const overlay = document.getElementById('loading-overlay');
  const toastContainer = document.getElementById('toast-container');
  const offlineBanner = document.getElementById('offline-banner');

  function showLoading() {
    loadingCount++;
    overlay.classList.remove('hidden');
  }

  function hideLoading() {
    loadingCount = Math.max(0, loadingCount - 1);
    if (loadingCount === 0) overlay.classList.add('hidden');
  }

  function toast(message, type = 'info', duration = 3000) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  function isOnline() {
    return navigator.onLine;
  }

  function updateOfflineBanner() {
    offlineBanner.classList.toggle('hidden', navigator.onLine);
  }

  window.addEventListener('online', updateOfflineBanner);
  window.addEventListener('offline', updateOfflineBanner);
  document.addEventListener('DOMContentLoaded', updateOfflineBanner);

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  document.addEventListener('click', (e) => {
    const closeTarget = e.target.closest('[data-close-modal]');
    if (closeTarget) {
      closeModal(closeTarget.getAttribute('data-close-modal'));
    }
    if (e.target.classList.contains('modal-backdrop')) {
      e.target.classList.add('hidden');
    }
  });

  return { showLoading, hideLoading, toast, isOnline, updateOfflineBanner, openModal, closeModal };
})();
