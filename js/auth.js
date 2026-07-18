// Password login gate. Not real security — just a UI barrier for a personal-use tool.
const APP_PASSWORD = "changeme";

const Auth = (() => {
  const SESSION_KEY = 'app_logged_in';

  function isLoggedIn() {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  }

  function login(password) {
    if (password === APP_PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, 'true');
      return true;
    }
    return false;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  return { isLoggedIn, login, logout };
})();
