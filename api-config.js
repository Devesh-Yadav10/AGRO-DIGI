(function () {
  var isGitHubPages = window.location.hostname.endsWith('github.io');
  window.AGRI_API_BASE = isGitHubPages
    ? 'https://agro-digi-api-humayun.onrender.com/api'
    : window.location.origin + '/api';
})();
