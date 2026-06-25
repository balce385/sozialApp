// ── Globaler Zustand ───────────────────────────────────────────────────────
let currentUser = null;

// ── Hilfsfunktionen ────────────────────────────────────────────────────────
function escapeHTML(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// ── localStorage-Datenspeicher ─────────────────────────────────────────────
function getUsers()           { return JSON.parse(localStorage.getItem('sz_users') || '[]'); }
function saveUsers(u)         { localStorage.setItem('sz_users', JSON.stringify(u)); }
function getPosts()           { return JSON.parse(localStorage.getItem('sz_posts') || '[]'); }
function savePosts(p)         { localStorage.setItem('sz_posts', JSON.stringify(p)); }
function getCurrentUserId()   { return localStorage.getItem('sz_current_user'); }
function saveCurrentUserId(id){ localStorage.setItem('sz_current_user', id); }
function clearCurrentUserId() { localStorage.removeItem('sz_current_user'); }

// ── DOM-Referenzen ─────────────────────────────────────────────────────────
const loginPage    = document.getElementById('login-page');
const registerPage = document.getElementById('register-page');
const mainPage     = document.getElementById('main-page');

// ── Seitennavigation ───────────────────────────────────────────────────────
function showLogin()    { setActivePage(loginPage); }
function showRegister() { setActivePage(registerPage); }

function showMainPage() {
  if (!currentUser) { showLogin(); return; }
  setActivePage(mainPage);
  aktualisiereProfilSidebar();
  showPage('feed');
  renderPosts();
}

function setActivePage(seite) {
  [loginPage, registerPage, mainPage].forEach(p => p && p.classList.remove('active'));
  if (seite) seite.classList.add('active');
}

function showPage(name) {
  document.querySelectorAll('.content-page').forEach(p => p.classList.remove('active'));
  const ziel = document.getElementById(`${name}-page`);
  if (ziel) ziel.classList.add('active');
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const navLink = document.querySelector(`.nav-link[onclick="showPage('${name}')"]`);
  if (navLink) navLink.classList.add('active');
  if (name === 'profile') ladeProfilSeite();
}

// ── Authentifizierung ──────────────────────────────────────────────────────
function login() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  if (!username || !password) { alert('Bitte Benutzername und Passwort eingeben.'); return; }
  const user = getUsers().find(u => u.username === username && u.password === password);
  if (!user) { alert('Falscher Benutzername oder Passwort.'); return; }
  currentUser = user;
  saveCurrentUserId(user.id);
  showMainPage();
}

function register() {
  const name     = document.getElementById('reg-name').value.trim();
  const username = document.getElementById('reg-username').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  if (!name || !username || !email || !password) { alert('Bitte alle Felder ausfüllen.'); return; }
  if (password.length < 6) { alert('Passwort muss mindestens 6 Zeichen lang sein.'); return; }
  const users = getUsers();
  if (users.find(u => u.username === username)) { alert('Benutzername bereits vergeben.'); return; }
  if (users.find(u => u.email === email))       { alert('E-Mail bereits registriert.');   return; }
  const user = {
    id: generateId(), name, username, email, password,
    bio: 'Soziale Arbeit Studierende*r', emoji: '🎓',
    followers: [], following: [], createdAt: new Date().toISOString()
  };
  users.push(user);
  saveUsers(users);
  currentUser = user;
  saveCurrentUserId(user.id);
  showMainPage();
}

function logout() {
  clearCurrentUserId();
  currentUser = null;
  showLogin();
}

// ── Profil ─────────────────────────────────────────────────────────────────
function aktualisiereProfilSidebar() {
  if (!currentUser) return;
  document.getElementById('profile-name').textContent     = currentUser.name;
  document.getElementById('profile-username').textContent = '@' + currentUser.username;
  document.getElementById('profile-avatar').textContent   = currentUser.emoji || '🎓';
  document.getElementById('compose-avatar').textContent   = currentUser.emoji || '🎓';
  document.getElementById('followers-count').textContent  = (currentUser.followers || []).length;
  document.getElementById('following-count').textContent  = (currentUser.following || []).length;
}

function ladeProfilSeite() {
  if (!currentUser) return;
  document.getElementById('profile-name-large').textContent     = currentUser.name;
  document.getElementById('profile-username-large').textContent = '@' + currentUser.username;
  document.getElementById('profile-avatar-large').textContent   = currentUser.emoji || '🎓';
  document.getElementById('profile-bio-display').textContent    = currentUser.bio || '';
  document.getElementById('profile-name-input').value = currentUser.name;
  document.getElementById('profile-bio').value         = currentUser.bio || '';
  document.getElementById('profile-emoji').value       = currentUser.emoji || '';
  renderUserPosts();
}

function updateProfile() {
  const name  = document.getElementById('profile-name-input').value.trim();
  const bio   = document.getElementById('profile-bio').value.trim();
  const emoji = document.getElementById('profile-emoji').value.trim();
  if (!name) { alert('Name ist erforderlich.'); return; }
  const users = getUsers();
  const idx   = users.findIndex(u => u.id === currentUser.id);
  if (idx !== -1) {
    users[idx] = { ...users[idx], name, bio, emoji };
    saveUsers(users);
    currentUser = users[idx];
  }
  aktualisiereProfilSidebar();
  ladeProfilSeite();
  alert('Profil erfolgreich aktualisiert! ✅');
}

// ── Posts / Feed ───────────────────────────────────────────────────────────
function zeitstempel(datum) {
  const diff = Date.now() - new Date(datum).getTime();
  const min  = Math.floor(diff / 60000);
  if (min < 1)  return 'Gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const std = Math.floor(min / 60);
  if (std < 24) return `vor ${std} Std.`;
  return `vor ${Math.floor(std / 24)} Tagen`;
}

function postHTML(post, eigenerPost = false) {
  const schonGeliket = currentUser && post.likes.includes(currentUser.id);
  const kommentare = (post.comments || []).map(k => `
    <div class="comment">
      <span>${k.userEmoji || '🎓'}</span>
      <div><span class="comment-author">${escapeHTML(k.userName || '')}</span>&nbsp;${escapeHTML(k.text)}</div>
    </div>`).join('');
  return `
    <div class="post" data-id="${post.id}">
      <div class="post-header">
        <div class="post-avatar">${post.userEmoji || '🎓'}</div>
        <div class="post-info">
          <h4>${escapeHTML(post.userName || '')}</h4>
          <p>@${escapeHTML(post.userUsername || '')}</p>
        </div>
        <span class="post-time">${zeitstempel(post.createdAt)}</span>
      </div>
      <p class="post-text">${escapeHTML(post.text)}</p>
      <div class="post-actions">
        <button class="action-btn ${schonGeliket ? 'liked' : ''}" onclick="toggleLike('${post.id}',${schonGeliket})">❤️ ${post.likes.length}</button>
        <button class="action-btn" onclick="toggleKommentare('${post.id}')">💬 ${post.comments.length}</button>
        ${eigenerPost ? `<button class="action-btn delete" onclick="deletePost('${post.id}')">🗑️ Löschen</button>` : ''}
      </div>
      <div id="kommentare-${post.id}" class="comments-section" style="display:none">
        <div id="kommentar-liste-${post.id}">${kommentare}</div>
        <div class="comment-compose">
          <input id="k-input-${post.id}" type="text" placeholder="Kommentieren…" maxlength="500"
            onkeydown="if(event.key==='Enter') addKommentar('${post.id}')" />
          <button onclick="addKommentar('${post.id}')">Senden</button>
        </div>
      </div>
    </div>`;
}

function renderPosts() {
  const container = document.getElementById('posts-container');
  const posts = getPosts().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  container.innerHTML = posts.length === 0
    ? '<p class="leer">Noch keine Beiträge. Sei der/die Erste!</p>'
    : posts.map(p => postHTML(p, currentUser && p.userId === currentUser.id)).join('');
}

function renderUserPosts() {
  const container = document.getElementById('user-posts-container');
  if (!container) return;
  const posts = getPosts().filter(p => p.userId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  container.innerHTML = posts.length === 0
    ? '<p class="leer">Noch keine eigenen Beiträge.</p>'
    : posts.map(p => postHTML(p, true)).join('');
}

function createPost() {
  const textarea = document.getElementById('post-text');
  const text = textarea.value.trim();
  if (!text) { alert('Bitte Text eingeben.'); return; }
  const posts = getPosts();
  posts.push({
    id: generateId(), userId: currentUser.id,
    userName: currentUser.name, userUsername: currentUser.username,
    userEmoji: currentUser.emoji || '🎓',
    text, likes: [], comments: [], createdAt: new Date().toISOString()
  });
  savePosts(posts);
  textarea.value = '';
  document.getElementById('char-count').textContent = '0 / 1000';
  renderPosts();
}

function toggleLike(postId, schonGeliket) {
  const posts = getPosts();
  const post  = posts.find(p => p.id === postId);
  if (!post) return;
  if (schonGeliket) {
    post.likes = post.likes.filter(id => id !== currentUser.id);
  } else if (!post.likes.includes(currentUser.id)) {
    post.likes.push(currentUser.id);
  }
  savePosts(posts);
  renderPosts();
}

function deletePost(postId) {
  if (!confirm('Beitrag wirklich löschen?')) return;
  savePosts(getPosts().filter(p => p.id !== postId));
  renderPosts();
  renderUserPosts();
}

function toggleKommentare(postId) {
  const div = document.getElementById(`kommentare-${postId}`);
  div.style.display = div.style.display === 'none' ? 'block' : 'none';
}

function addKommentar(postId) {
  const input = document.getElementById(`k-input-${postId}`);
  const text  = input.value.trim();
  if (!text) return;
  const posts = getPosts();
  const post  = posts.find(p => p.id === postId);
  if (!post) return;
  post.comments.push({
    id: generateId(), userId: currentUser.id,
    userName: currentUser.name, userEmoji: currentUser.emoji || '🎓',
    text, createdAt: new Date().toISOString()
  });
  savePosts(posts);
  input.value = '';
  document.getElementById(`kommentar-liste-${postId}`).innerHTML =
    post.comments.map(k => `
      <div class="comment">
        <span>${k.userEmoji || '🎓'}</span>
        <div><span class="comment-author">${escapeHTML(k.userName || '')}</span>&nbsp;${escapeHTML(k.text)}</div>
      </div>`).join('');
}

// ── Initialisierung ────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const textarea = document.getElementById('post-text');
  if (textarea) {
    textarea.addEventListener('input', () => {
      document.getElementById('char-count').textContent = `${textarea.value.length} / 1000`;
    });
  }
  const userId = getCurrentUserId();
  if (userId) {
    currentUser = getUsers().find(u => u.id === userId) || null;
    if (currentUser) { showMainPage(); } else { showLogin(); }
  } else {
    showLogin();
  }
});
