// GitHub Contents API — reads and writes data/products.json and data/sales.json
// directly in the repo, using a fine-grained Personal Access Token stored in localStorage.
const GitHubAPI = (() => {
  const OWNER = 'PetarIvanov03';
  const REPO = 'CosmeticsStorage';
  const BRANCH = 'main';
  const TOKEN_KEY = 'gh_pat';
  const API_BASE = `https://api.github.com/repos/${OWNER}/${REPO}`;

  // Set by app.js — called whenever a request fails due to an invalid/expired token.
  let onAuthError = () => {};

  function setAuthErrorHandler(fn) {
    onAuthError = fn;
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function hasToken() {
    return !!getToken();
  }

  function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  }

  function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
  }

  function authHeaders(token) {
    return {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    };
  }

  // Tests a token by fetching the repo itself. Returns true/false, throws on network error.
  async function testToken(token) {
    if (!UI.isOnline()) {
      throw new Error('No connection, please try again.');
    }
    const res = await fetch(API_BASE, { headers: authHeaders(token) });
    return res.ok;
  }

  function b64EncodeUnicode(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }

  function b64DecodeUnicode(str) {
    return decodeURIComponent(escape(atob(str)));
  }

  async function handleResponse(res, path) {
    if (res.status === 401 || res.status === 403) {
      clearToken();
      onAuthError('Your GitHub token is invalid, expired, or missing permissions. Please reconnect.');
      throw new Error('Authentication failed');
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`GitHub API error (${res.status}) on ${path}: ${body}`);
    }
    return res.json();
  }

  // Returns { data, sha } — data is the parsed JSON content of the file.
  async function getFile(path) {
    if (!UI.isOnline()) {
      throw new Error('No connection, please try again.');
    }
    const token = getToken();
    UI.showLoading();
    try {
      const res = await fetch(`${API_BASE}/contents/${path}?ref=${BRANCH}`, {
        headers: authHeaders(token),
      });
      const json = await handleResponse(res, path);
      const content = b64DecodeUnicode(json.content.replace(/\n/g, ''));
      return { data: JSON.parse(content), sha: json.sha };
    } finally {
      UI.hideLoading();
    }
  }

  // Writes dataObject (as JSON) to path. sha must be the current file sha to avoid a 409 conflict.
  // Returns the new sha.
  async function saveFile(path, dataObject, sha, commitMessage) {
    if (!UI.isOnline()) {
      throw new Error('No connection, please try again.');
    }
    const token = getToken();
    UI.showLoading();
    try {
      const body = {
        message: commitMessage || `Update ${path}`,
        content: b64EncodeUnicode(JSON.stringify(dataObject, null, 2)),
        sha,
        branch: BRANCH,
      };
      const res = await fetch(`${API_BASE}/contents/${path}`, {
        method: 'PUT',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await handleResponse(res, path);
      return json.content.sha;
    } finally {
      UI.hideLoading();
    }
  }

  return {
    hasToken,
    getToken,
    saveToken,
    clearToken,
    testToken,
    getFile,
    saveFile,
    setAuthErrorHandler,
  };
})();
