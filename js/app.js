// Main entry point: screen routing, login, token setup, tab navigation, logout.
(() => {
  const loginScreen = document.getElementById('login-screen');
  const tokenScreen = document.getElementById('token-screen');
  const appScreen = document.getElementById('app-screen');

  const loginForm = document.getElementById('login-form');
  const loginPassword = document.getElementById('login-password');
  const loginError = document.getElementById('login-error');

  const tokenForm = document.getElementById('token-form');
  const tokenInput = document.getElementById('token-input');
  const tokenError = document.getElementById('token-error');

  let appInitialized = false;

  function showOnly(screen) {
    [loginScreen, tokenScreen, appScreen].forEach((s) => s.classList.add('hidden'));
    screen.classList.remove('hidden');
  }

  async function enterApp() {
    showOnly(appScreen);
    if (!appInitialized) {
      appInitialized = true;
      await Products.init();
      await Sales.init();
    }
  }

  function routeAfterLogin() {
    if (!GitHubAPI.hasToken()) {
      showOnly(tokenScreen);
    } else {
      enterApp();
    }
  }

  function init() {
    if (Auth.isLoggedIn()) {
      routeAfterLogin();
    } else {
      showOnly(loginScreen);
    }
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    if (Auth.login(loginPassword.value)) {
      loginPassword.value = '';
      routeAfterLogin();
    } else {
      loginError.classList.remove('hidden');
    }
  });

  tokenForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    tokenError.classList.add('hidden');
    const token = tokenInput.value.trim();
    if (!token) return;

    try {
      const valid = await GitHubAPI.testToken(token);
      if (!valid) {
        tokenError.textContent = 'Invalid token or missing repository access. Please check the token and try again.';
        tokenError.classList.remove('hidden');
        return;
      }
      GitHubAPI.saveToken(token);
      tokenInput.value = '';
      enterApp();
    } catch (err) {
      tokenError.textContent = err.message || 'Could not verify token. Please try again.';
      tokenError.classList.remove('hidden');
    }
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    Auth.logout();
    appInitialized = false;
    showOnly(loginScreen);
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${tab}`);
      });
    });
  });

  GitHubAPI.setAuthErrorHandler((message) => {
    appInitialized = false;
    showOnly(tokenScreen);
    tokenError.textContent = message;
    tokenError.classList.remove('hidden');
    UI.toast(message, 'error', 4000);
  });

  document.addEventListener('DOMContentLoaded', init);
})();
