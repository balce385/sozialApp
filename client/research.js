// ── Konfiguration ──────────────────────────────────────────────────────────
const GEMINI_KEY = 'AIzaSyDvQZ0_q0Md5132C3cW7ECxA0096H5cbzY';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`;

// ── Auth-Schutz ────────────────────────────────────────────────────────────
if (!localStorage.getItem('sz_current_user')) {
  window.location.href = 'index.html';
}

// ── Hilfsfunktionen ────────────────────────────────────────────────────────
function logout() {
  localStorage.removeItem('sz_current_user');
  window.location.href = 'index.html';
}

function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderMarkdown(text) {
  return String(text || '')
    .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,   '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

function setLaden(btnId, laden, origText = '') {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (laden) {
    btn.dataset.origText = origText || btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Wird verarbeitet…';
  } else {
    btn.disabled = false;
    btn.innerHTML = origText || btn.dataset.origText || btn.innerHTML;
  }
}

// ── GEMINI REST API ────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `Du bist ein akademischer Assistent, spezialisiert auf Soziale Arbeit in Deutschland.
Antworte immer auf Deutsch. Schreibe professionell und präzise. Verwende korrekte Fachbegriffe.`;

async function geminiAnfrage(prompt, verlauf = []) {
  const contents = verlauf.map(v => ({
    role:  v.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: v.content }]
  }));
  contents.push({ role: 'user', parts: [{ text: prompt }] });

  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API-Fehler ${res.status}`);
  }
  const daten = await res.json();
  return daten.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// ── TAB-NAVIGATION ─────────────────────────────────────────────────────────
function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector(`.tab[onclick="showTab('${name}')"]`)?.classList.add('active');
  document.getElementById(`${name}-tab`)?.classList.add('active');
  ({ bibliothek: searchLibrary, datenbanken: ladeDatenbankListe,
     fallstudien: () => loadCaseStudies(), tools: loadFlashcards,
     netzwerk: () => { loadGroups(); loadMentors(); },
     ressourcen: loadResources, ki: () => {} })[name]?.();
}

// ── BIBLIOTHEK ─────────────────────────────────────────────────────────────
const BIBLIOTHEK = [
  { title:'Grundriss Soziale Arbeit', author:'Thole, W.', year:2012, category:'sozialarbeit', publisher:'VS Verlag', description:'Standardwerk – Einführung in Geschichte, Theorie und Praxis.', pages:1064 },
  { title:'Einführung in die Soziale Arbeit', author:'Galuske, M.', year:2011, category:'sozialarbeit', publisher:'Juventa', description:'Klassische Einführung mit Überblick über Methoden, Handlungsfelder und Theorien.', pages:368 },
  { title:'Klinische Sozialarbeit', author:'Pauls, H.', year:2011, category:'sozialarbeit', publisher:'Beltz Juventa', description:'Theorie und Praxis klinischer Sozialarbeit im Gesundheitswesen.', pages:336 },
  { title:'Sozialgesetzbuch VIII – Kinder- und Jugendhilfe', author:'Münder, J. et al.', year:2022, category:'recht', publisher:'Nomos', description:'Kommentar zum SGB VIII mit allen aktuellen Änderungen durch das KJSG.', pages:1200 },
  { title:'Soziale Arbeit als Menschenrechtsprofession', author:'Staub-Bernasconi, S.', year:2007, category:'sozialarbeit', publisher:'Haupt', description:'Begründung Sozialer Arbeit als internationale Menschenrechtsprofession.', pages:312 },
  { title:'Entwicklungspsychologie', author:'Oerter, R. & Montada, L.', year:2008, category:'psychologie', publisher:'Beltz', description:'Standardwerk der Entwicklungspsychologie – Lebensspanne und Entwicklungsaufgaben.', pages:1064 },
  { title:'Systemische Soziale Arbeit', author:'Pantucek-Eisenbacher, P.', year:2019, category:'methoden', publisher:'Beltz Juventa', description:'Systemtheoretische Grundlagen und ihre Anwendung in der Sozialen Arbeit.', pages:248 },
  { title:'Motivierende Gesprächsführung', author:'Miller, W. R. & Rollnick, S.', year:2015, category:'methoden', publisher:'Lambertus', description:'Motivational Interviewing für Beratung und Therapie.', pages:456 }
];

function getCategoryName(cat) {
  return { sozialarbeit:'Soziale Arbeit', psychologie:'Psychologie', recht:'Recht', methoden:'Methoden' }[cat] || cat;
}

function searchLibrary() {
  const suche    = (document.getElementById('lib-search')?.value || '').toLowerCase();
  const aktiv    = document.querySelector('.filter-btn.active');
  const category = aktiv ? aktiv.dataset.category : 'all';
  let items = BIBLIOTHEK;
  if (category && category !== 'all') items = items.filter(i => i.category === category);
  if (suche) items = items.filter(i =>
    i.title.toLowerCase().includes(suche) || i.author.toLowerCase().includes(suche) ||
    i.description.toLowerCase().includes(suche));
  document.getElementById('library-results').innerHTML = items.length === 0
    ? '<p class="leer">Keine Bücher gefunden.</p>'
    : items.map(item => `
        <div class="library-card">
          <span class="badge">${getCategoryName(item.category)}</span>
          <h3>${escapeHTML(item.title)}</h3>
          <p><strong>Autor:</strong> ${escapeHTML(item.author)} (${item.year})</p>
          <p><strong>Verlag:</strong> ${escapeHTML(item.publisher)}</p>
          <p>${escapeHTML(item.description)}</p>
          <p><small>${item.pages} Seiten</small></p>
        </div>`).join('');
}

function filterLib(btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  searchLibrary();
}

// ── ONLINE-DATENBANKEN ─────────────────────────────────────────────────────
let aktivDB = 'openalex', dbSeite = 1;

const DB_INFO = {
  openalex:        { info:'<strong>OpenAlex</strong> — 200+ Mio. Werke, komplett kostenlos.<br><span class="tipp">💡 Suche: "Soziale Arbeit", "SGB VIII", "social work"</span>' },
  semanticscholar: { info:'<strong>Semantic Scholar</strong> — KI-gestützte Suche, Zitationsanalyse.<br><span class="tipp">💡 Ideal für englischsprachige Paper.</span>' },
  crossref:        { info:'<strong>CrossRef</strong> — DOI-Auflösung & Metadaten für 140+ Mio. Werke.<br><span class="tipp">💡 Gut zum Verifizieren von Zitationsangaben.</span>' }
};

const DATENBANK_LISTE = [
  { name:'OpenAlex',         url:'https://openalex.org',                             beschreibung:'200+ Mio. Werke, kostenlos.',                fokus:'Allgemein',          sprache:'EN/DE', kostenlos:true,  api:true,  tipp:'Bester Einstieg.' },
  { name:'Semantic Scholar', url:'https://www.semanticscholar.org',                  beschreibung:'KI-gestützte Suche, Zitationsanalyse.',      fokus:'Allgemein',          sprache:'EN',    kostenlos:true,  api:true  },
  { name:'CrossRef',         url:'https://www.crossref.org',                         beschreibung:'DOI-Auflösung für 140+ Mio. Werke.',         fokus:'Allgemein',          sprache:'EN/DE', kostenlos:true,  api:true  },
  { name:'SSOAR',            url:'https://www.ssoar.info',                           beschreibung:'Open-Access Sozialwissenschaften.',           fokus:'Sozialwissenschaft', sprache:'DE',    kostenlos:true,  api:false },
  { name:'BASE',             url:'https://www.base-search.net',                      beschreibung:'350+ Mio. Open-Access-Dokumente.',            fokus:'Interdisziplinär',   sprache:'Multi', kostenlos:true,  api:false },
  { name:'DOAJ',             url:'https://doaj.org',                                 beschreibung:'Peer-reviewte Open-Access-Journals.',         fokus:'Peer-Review',        sprache:'Multi', kostenlos:true,  api:false },
  { name:'DZI SoLit',        url:'https://www.dzi.de/solit/',                        beschreibung:'Spezialdatenbank Soziale Arbeit.',            fokus:'Soziale Arbeit',     sprache:'DE',    kostenlos:false, api:false },
  { name:'FIS Bildung',      url:'https://www.fachportal-paedagogik.de/fis_bildung', beschreibung:'Fachinformationssystem Bildung.',             fokus:'Bildung',            sprache:'DE',    kostenlos:true,  api:false },
  { name:'socialnet',        url:'https://www.socialnet.de',                         beschreibung:'Fachinformationen Soziale Arbeit.',           fokus:'Soziale Arbeit',     sprache:'DE',    kostenlos:true,  api:false },
  { name:'DBSH',             url:'https://www.dbsh.de',                              beschreibung:'Berufsverband – Ethikkodex & Publikationen.', fokus:'Berufsverband',      sprache:'DE',    kostenlos:true,  api:false }
];

function switchDB(db, btn) {
  aktivDB = db;
  document.querySelectorAll('.db-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const suchArea   = document.getElementById('db-search-area');
  const infoBox    = document.getElementById('db-filter-info');
  const uebersicht = document.getElementById('uebersicht-area');
  const results    = document.getElementById('db-results');
  const pag        = document.getElementById('db-pagination');
  if (db === 'uebersicht') {
    suchArea.style.display = 'none'; infoBox.style.display = 'none';
    uebersicht.style.display = 'block'; results.innerHTML = ''; pag.innerHTML = '';
    ladeDatenbankListe(); return;
  }
  suchArea.style.display = 'flex'; infoBox.style.display = 'block';
  uebersicht.style.display = 'none'; infoBox.innerHTML = DB_INFO[db]?.info || '';
  results.innerHTML = ''; pag.innerHTML = ''; dbSeite = 1;
}

function invertedAbstract(inv) {
  if (!inv) return '';
  const pos = {};
  for (const [w, positions] of Object.entries(inv)) for (const p of positions) pos[p] = w;
  return Object.keys(pos).sort((a,b) => a-b).map(k => pos[k]).join(' ');
}

async function searchDB(seite = 1) {
  const q = document.getElementById('db-search').value.trim();
  if (!q) { alert('Bitte einen Suchbegriff eingeben.'); return; }
  dbSeite = seite;
  const results = document.getElementById('db-results');
  const pag     = document.getElementById('db-pagination');
  results.innerHTML = '<p class="loading">🔍 Suche läuft…</p>';
  pag.innerHTML = '';
  try {
    let daten;
    if (aktivDB === 'openalex') {
      const r = await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=15&page=${seite}&mailto=sozialapp@example.com`);
      if (!r.ok) throw new Error(`OpenAlex Fehler ${r.status}`);
      const d = await r.json();
      daten = { gesamt: d.meta?.count || 0, ergebnisse: (d.results||[]).map(w => ({
        titel: w.title||'—',
        autoren: (w.authorships||[]).map(a=>a.author?.display_name).filter(Boolean).slice(0,3).join(', '),
        jahr: w.publication_year, quelle: w.primary_location?.source?.display_name||'',
        doi: w.doi||'', oa_url: w.open_access?.oa_url||'',
        abstract: invertedAbstract(w.abstract_inverted_index).slice(0,300)
      })) };
    } else if (aktivDB === 'semanticscholar') {
      const r = await fetch(`https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(q)}&limit=15&fields=title,authors,year,journal,externalIds,openAccessPdf,citationCount,abstract`);
      if (!r.ok) throw new Error(`Semantic Scholar Fehler ${r.status}`);
      const d = await r.json();
      daten = { gesamt: d.total||0, ergebnisse: (d.data||[]).map(p => ({
        titel: p.title||'—', autoren: (p.authors||[]).map(a=>a.name).slice(0,3).join(', '),
        jahr: p.year, quelle: p.journal?.name||'', doi: p.externalIds?.DOI||'',
        pdf_url: p.openAccessPdf?.url||'', zitiert: p.citationCount,
        abstract: (p.abstract||'').slice(0,300)
      })) };
    } else if (aktivDB === 'crossref') {
      const r = await fetch(`https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=15&mailto=sozialapp@example.com`);
      if (!r.ok) throw new Error(`CrossRef Fehler ${r.status}`);
      const d = await r.json();
      daten = { gesamt: d.message?.['total-results']||0, ergebnisse: (d.message?.items||[]).map(item => ({
        titel: Array.isArray(item.title) ? item.title[0] : (item.title||'—'),
        autoren: (item.author||[]).map(a=>[a.family,a.given].filter(Boolean).join(', ')).slice(0,3).join('; '),
        jahr: item.published?.['date-parts']?.[0]?.[0]||'', quelle: item['container-title']?.[0]||'',
        doi: item.DOI||'', abstract: (item.abstract||'').replace(/<[^>]+>/g,'').slice(0,300)
      })) };
    }
    renderDBResults(daten, seite);
  } catch (err) {
    results.innerHTML = `<p class="error">Fehler: ${err.message}</p>`;
  }
}

function renderDBResults(daten, seite) {
  const results = document.getElementById('db-results');
  const pag     = document.getElementById('db-pagination');
  const liste   = daten.ergebnisse || [];
  if (liste.length === 0) { results.innerHTML = '<p class="leer">Keine Ergebnisse gefunden.</p>'; return; }
  results.innerHTML = `<p style="color:var(--text-soft);font-size:.85rem;margin-bottom:12px">${(daten.gesamt||0).toLocaleString('de')} Ergebnisse gefunden</p>`
    + liste.map(item => {
      const doi    = item.doi || '';
      const doiUrl = doi.startsWith('http') ? doi : doi ? `https://doi.org/${doi}` : '';
      const pdfUrl = item.oa_url || item.pdf_url || '';
      return `<div class="db-result-card">
        <h4>${escapeHTML(item.titel||'—')}</h4>
        <p class="meta">${escapeHTML(item.autoren||'')} ${item.jahr?`(${item.jahr})`:''} ${item.quelle?`• ${escapeHTML(item.quelle)}`:''}</p>
        ${item.abstract?`<p class="abstract">${escapeHTML(item.abstract)}…</p>`:''}
        <div class="links">
          ${doiUrl?`<a href="${escapeHTML(doiUrl)}" target="_blank" rel="noopener">DOI</a>`:''}
          ${pdfUrl?`<a href="${escapeHTML(pdfUrl)}" target="_blank" rel="noopener" class="oa-badge">📄 Open Access</a>`:''}
          ${item.zitiert!=null?`<span class="zitiert-badge">📊 ${item.zitiert} Zitate</span>`:''}
        </div>
      </div>`;
    }).join('');
  const gesamtSeiten = Math.min(Math.ceil((daten.gesamt||0)/15), 10);
  if (gesamtSeiten > 1) {
    pag.innerHTML = '';
    if (seite > 1) { const b=document.createElement('button'); b.className='pag-btn'; b.textContent='← Zurück'; b.onclick=()=>searchDB(seite-1); pag.appendChild(b); }
    const info=document.createElement('span'); info.style.cssText='padding:8px 16px;color:var(--text-soft);font-size:.85rem'; info.textContent=`Seite ${seite} von ${gesamtSeiten}`; pag.appendChild(info);
    if (seite < gesamtSeiten) { const b=document.createElement('button'); b.className='pag-btn'; b.textContent='Weiter →'; b.onclick=()=>searchDB(seite+1); pag.appendChild(b); }
  }
}

function ladeDatenbankListe() {
  const container = document.getElementById('db-liste-container');
  if (!container) return;
  container.innerHTML = DATENBANK_LISTE.map(db => `
    <div class="db-liste-card">
      <h4><a href="${escapeHTML(db.url)}" target="_blank" rel="noopener">${escapeHTML(db.name)} ↗</a></h4>
      <p class="desc">${escapeHTML(db.beschreibung)}</p>
      <div class="tags">
        <span class="tag">${escapeHTML(db.fokus)}</span>
        <span class="tag">${escapeHTML(db.sprache)}</span>
        ${db.kostenlos?'<span class="tag gruen">✓ Kostenlos</span>':'<span class="tag">Hochschullizenz</span>'}
        ${db.api?'<span class="tag gruen">API-Suche</span>':''}
      </div>
      ${db.tipp?`<p class="tipp-box">💡 ${escapeHTML(db.tipp)}</p>`:''}
    </div>`).join('');
}

// ── FALLSTUDIEN ─────────────────────────────────────────────────────────────
const FALLSTUDIEN = [
  { title:'Schulverweigerung – Jugendlicher Kevin (15)', category:'jugend', alter:'15 Jahre', emoji:'🏫',
    situation:'Kevin besucht seit 3 Monaten nicht mehr die Schule. Die Eltern sind überfordert.',
    problem:'Schulverweigerung, soziale Isolation, familiäre Konflikte, Verdacht auf Mobbing.',
    intervention:'Einzelberatung, systemische Familienberatung, Schulsozialarbeit, Clearing-Gespräch Jugendamt.',
    ergebnis:'Schrittweise Wiedereingliederung nach Schulwechsel; familiäre Situation stabilisiert.', dauer:'6 Monate' },
  { title:'Suchtproblematik – Erwachsener Marc (34)', category:'sucht', alter:'34 Jahre', emoji:'💊',
    situation:'Marc ist seit 5 Jahren alkoholabhängig. Er hat seinen Job verloren und droht seine Wohnung zu verlieren.',
    problem:'Alkoholabhängigkeit, drohende Obdachlosigkeit, soziale Isolation, Schulden.',
    intervention:'Motivierende Gesprächsführung, Suchtberatungsstelle, Schuldnerberatung, Wohnerhalt.',
    ergebnis:'Entwöhnungsbehandlung, Wohnsicherung, erste Entschuldung.', dauer:'8 Monate' },
  { title:'Pflegefall – Rentnerin Hildegard (78)', category:'pflege', alter:'78 Jahre', emoji:'👵',
    situation:'Hildegard lebt allein, zeigt Anzeichen von Demenz. Tochter wohnt 200 km entfernt.',
    problem:'Beginnende Demenz, Selbstgefährdung, soziale Isolation, Überforderung Angehörige.',
    intervention:'Pflegegutachten, ambulanter Pflegedienst, Tagesbetreuung, Angehörigenberatung.',
    ergebnis:'Pflegegrad 2 bewilligt, stabile ambulante Versorgung.', dauer:'4 Monate' }
];

function loadCaseStudies(category = '') {
  let cases = FALLSTUDIEN;
  if (category && category !== 'all') cases = cases.filter(c => c.category === category);
  document.getElementById('case-results').innerHTML = cases.length === 0
    ? '<p class="leer">Keine Fallstudien gefunden.</p>'
    : cases.map(c => `
        <div class="case-card">
          <div class="case-header"><h3>${escapeHTML(c.title)}</h3><span class="case-emoji">${c.emoji||'📋'}</span></div>
          <p><strong>Kategorie:</strong> ${escapeHTML(c.category)}</p>
          <p><strong>Alter:</strong> ${escapeHTML(c.alter)}</p>
          <p><strong>Situation:</strong> ${escapeHTML(c.situation)}</p>
          <p><strong>Problem:</strong> ${escapeHTML(c.problem)}</p>
          <p><strong>Intervention:</strong> ${escapeHTML(c.intervention)}</p>
          <p><strong>Ergebnis:</strong> ${escapeHTML(c.ergebnis)}</p>
          <p><small>⏱ Dauer: ${escapeHTML(c.dauer)}</small></p>
        </div>`).join('');
}

function filterCases(btn) {
  document.querySelectorAll('#fallstudien-tab .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  loadCaseStudies(btn.dataset.category);
}

// ── KARTEIKARTEN ───────────────────────────────────────────────────────────
const KARTEIKARTEN = [
  { question:'Was ist die IFSW-Definition Sozialer Arbeit (2014)?', answer:'Soziale Arbeit fördert sozialen Wandel, Zusammenhalt sowie Stärkung von Menschen. Grundlage: Menschenrechte und soziale Gerechtigkeit.' },
  { question:'Was ist das Subsidiaritätsprinzip?', answer:'Übergeordnete Instanzen sollen nur tätig werden, wenn untergeordnete die Aufgabe nicht selbst bewältigen können.' },
  { question:'Was regelt § 8a SGB VIII?', answer:'Schutzauftrag bei Kindeswohlgefährdung: Jugendamt muss bei Hinweisen tätig werden, Hausbesuch, ggf. Einschaltung Familiengericht.' },
  { question:'Was ist die lebensweltorientierte Soziale Arbeit (Thiersch)?', answer:'Soziale Arbeit setzt an den Alltagswelten der Menschen an. Ziel: Gelingendes Alltagsleben in Raum, Zeit und sozialen Bezügen.' },
  { question:'Was ist der Capabilities-Ansatz (Sen/Nussbaum)?', answer:'Menschen sollen grundlegende Fähigkeiten entwickeln und nutzen können. Basis für gerechtigkeitsorientierte Soziale Arbeit.' },
  { question:'Was ist Empowerment in der Sozialen Arbeit?', answer:'Stärkung der Selbstbestimmung von Klient*innen. Ressourcenorientierter Ansatz: Stärken statt Defizite betonen.' },
  { question:'Was ist Case Management?', answer:'Koordination von Hilfsangeboten für komplexe Bedarfslagen. Phasen: Assessment → Zielvereinbarung → Planung → Durchführung → Monitoring → Evaluation.' },
  { question:'Was ist der Unterschied zwischen SGB VIII und SGB XII?', answer:'SGB VIII: Kinder- und Jugendhilfe (bis 27 Jahre). SGB XII: Sozialhilfe für Erwachsene ohne ausreichende Mittel.' }
];

let alleKarten = [], aktuelleKarte = 0, karteUmgedreht = false;

function loadFlashcards() { alleKarten = KARTEIKARTEN; zeigeKarte(0); }

function zeigeKarte(index) {
  if (!alleKarten.length) return;
  aktuelleKarte = index; karteUmgedreht = false;
  document.getElementById('flashcard-inner').classList.remove('flipped');
  document.getElementById('card-question').textContent = alleKarten[index].question;
  document.getElementById('card-answer').textContent   = alleKarten[index].answer;
  document.getElementById('card-counter').textContent  = `${index+1} / ${alleKarten.length}`;
}

function flipCard() { karteUmgedreht=!karteUmgedreht; document.getElementById('flashcard-inner').classList.toggle('flipped'); }
function nextCard() { zeigeKarte((aktuelleKarte+1) % alleKarten.length); }
function prevCard() { zeigeKarte((aktuelleKarte-1+alleKarten.length) % alleKarten.length); }

// ── POMODORO-TIMER ─────────────────────────────────────────────────────────
let timerInterval=null, timerSek=0, timerMin=25, timerLaeuft=false;

function setTimerMinutes(min) { if (!timerLaeuft) { timerMin=parseInt(min)||25; timerSek=0; updateTimerDisplay(); } }

function startTimer() {
  if (timerLaeuft) return;
  timerLaeuft = true;
  timerInterval = setInterval(() => {
    if (timerSek===0) {
      if (timerMin===0) { clearInterval(timerInterval); timerLaeuft=false; alert('⏱️ Lernsession beendet!'); return; }
      timerMin--; timerSek=59;
    } else { timerSek--; }
    updateTimerDisplay();
  }, 1000);
}

function resetTimer() {
  clearInterval(timerInterval); timerLaeuft=false;
  timerMin=parseInt(document.getElementById('timer-min')?.value)||25; timerSek=0;
  updateTimerDisplay();
}

function updateTimerDisplay() {
  document.getElementById('timer-display').textContent =
    `${String(timerMin).padStart(2,'0')}:${String(timerSek).padStart(2,'0')}`;
}

// ── ZITIERGENERATOR ────────────────────────────────────────────────────────
function generateCitation() {
  const typ=document.getElementById('cite-type').value, autor=document.getElementById('cite-author').value.trim(),
        jahr=document.getElementById('cite-year').value.trim(), titel=document.getElementById('cite-title').value.trim(),
        verlag=document.getElementById('cite-publisher').value.trim(), ort=document.getElementById('cite-ort').value.trim();
  if (!autor||!jahr||!titel) { alert('Bitte Autor, Jahr und Titel ausfüllen.'); return; }
  let zitat = typ==='buch'
    ? `${escapeHTML(autor)} (${jahr}). <em>${escapeHTML(titel)}</em>. ${ort?escapeHTML(ort)+': ':''}${escapeHTML(verlag)}.`
    : typ==='artikel'
    ? `${escapeHTML(autor)} (${jahr}). ${escapeHTML(titel)}. <em>${escapeHTML(verlag)}</em>.`
    : `${escapeHTML(autor)} (${jahr}). ${escapeHTML(titel)}. In ${escapeHTML(verlag)}.`;
  const result=document.getElementById('citation-result');
  result.innerHTML=`<strong>APA-Zitat:</strong><br>${zitat}`;
  result.classList.add('show');
}

// ── NOTENRECHNER ───────────────────────────────────────────────────────────
let notenListe = [];

function addNote() {
  const note=parseFloat(document.getElementById('note-input').value);
  const gewicht=parseInt(document.getElementById('gewicht-input').value)||100;
  if (isNaN(note)||note<1||note>5) { alert('Note muss zwischen 1.0 und 5.0 liegen.'); return; }
  notenListe.push({ note, gewicht });
  renderNotenListe();
  document.getElementById('note-input').value='';
  document.getElementById('gewicht-input').value='';
}

function renderNotenListe() {
  document.getElementById('noten-liste').innerHTML = notenListe.map((n,i) =>
    `<div class="noten-eintrag"><span>Note ${n.note.toFixed(1)}</span><span>Gewichtung ${n.gewicht}%</span>
     <button onclick="notenListe.splice(${i},1);renderNotenListe()" style="background:none;border:none;cursor:pointer;color:#c62828">✕</button></div>`
  ).join('') || '<p style="color:var(--text-soft);font-size:.85rem">Noch keine Noten hinzugefügt.</p>';
}

function berechneNoten() {
  if (!notenListe.length) { alert('Bitte zuerst Noten hinzufügen.'); return; }
  const gesGewicht=notenListe.reduce((s,n)=>s+n.gewicht,0);
  const durchschnitt=notenListe.reduce((s,n)=>s+n.note*n.gewicht,0)/gesGewicht;
  const result=document.getElementById('grade-result');
  result.innerHTML=`<strong>Gewichteter Durchschnitt: ${durchschnitt.toFixed(2)}</strong><br>${notenListe.length} Note(n) · Gesamtgewichtung: ${gesGewicht}%`;
  result.classList.add('show');
}

// ── KI-ASSISTENT ───────────────────────────────────────────────────────────
function switchKI(panel) {
  document.querySelectorAll('.ki-tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.ki-panel').forEach(p=>p.classList.remove('active'));
  document.querySelector(`.ki-tab[onclick="switchKI('${panel}')"]`)?.classList.add('active');
  document.getElementById(`ki-${panel}`)?.classList.add('active');
}

async function formulierungshilfe() {
  const text=document.getElementById('formul-text').value.trim();
  const modus=document.getElementById('formul-modus').value;
  if (!text) { alert('Bitte Text eingeben.'); return; }
  setLaden('formul-btn', true);
  document.getElementById('formul-result').style.display='none';
  const anweisungen={
    verbessern:'Verbessere sprachlich und stilistisch für akademisches Schreiben:',
    umformulieren:'Formuliere vollständig um (gleicher Sinn, akademischer Stil):',
    kuerzen:'Kürze auf das Wesentliche:',
    erweitern:'Erweitere mit Fachbegriffen der Sozialen Arbeit:',
    korrektorat:'Korrigiere Grammatik, Rechtschreibung und akademischen Stil:'
  };
  try {
    const ergebnis=await geminiAnfrage(`${anweisungen[modus]||anweisungen.verbessern}\n\n---\n${text}\n---\n\nNur den überarbeiteten Text, ohne Erklärungen.`);
    document.getElementById('formul-output').innerHTML=renderMarkdown(ergebnis);
    document.getElementById('formul-result').style.display='block';
  } catch(err) { alert('KI-Fehler: '+err.message); }
  finally { setLaden('formul-btn', false, '🤖 KI überarbeiten lassen'); }
}

async function kiFallanalyse() {
  const name=document.getElementById('ki-fall-name').value.trim();
  const bereich=document.getElementById('ki-fall-bereich').value;
  const situation=document.getElementById('ki-fall-situation').value.trim();
  const hintergrund=document.getElementById('ki-fall-hintergrund').value.trim();
  const ziele=document.getElementById('ki-fall-ziele').value.trim();
  if (!name||!situation||!ziele) { alert('Bitte Name, Situation und Ziele ausfüllen.'); return; }
  setLaden('fall-btn', true);
  document.getElementById('fall-result').style.display='none';
  const prompt=`Professionelle Fallanalyse:\n**Fall:** ${name}\n**Arbeitsfeld:** ${bereich}\n**Situation:** ${situation}\n**Hintergrund:** ${hintergrund||'N/A'}\n**Ziele:** ${ziele}\n\n## 1. Problemanalyse\n## 2. Ressourcenanalyse\n## 3. Empfohlene Interventionen\n## 4. Kooperationspartner\n## 5. Rechtliche Grundlagen\n## 6. Nächste Schritte`;
  try {
    const analyse=await geminiAnfrage(prompt);
    document.getElementById('fall-output').innerHTML=renderMarkdown(analyse);
    document.getElementById('fall-result').style.display='block';
  } catch(err) { alert('KI-Fehler: '+err.message); }
  finally { setLaden('fall-btn', false, '🤖 Fallanalyse erstellen'); }
}

async function kiRecherche() {
  const frage=document.getElementById('recherche-frage').value.trim();
  const kontext=document.getElementById('recherche-kontext').value.trim();
  if (!frage) { alert('Bitte eine Frage eingeben.'); return; }
  setLaden('recherche-btn', true);
  document.getElementById('recherche-result').style.display='none';
  const prompt=`Recherchefrage Soziale Arbeit:\n**Frage:** ${frage}\n**Kontext:** ${kontext||'Allgemein'}\n\n## Kernaussagen\n## Fachlicher Hintergrund\n## Wichtige Fachbegriffe\n## Empfohlene Quellen (SSOAR, OpenAlex, BASE, DOAJ)`;
  try {
    const antwort=await geminiAnfrage(prompt);
    document.getElementById('recherche-output').innerHTML=renderMarkdown(antwort);
    document.getElementById('recherche-result').style.display='block';
  } catch(err) { alert('KI-Fehler: '+err.message); }
  finally { setLaden('recherche-btn', false, '🤖 Recherche starten'); }
}

let chatVerlauf = [];

async function chatSenden() {
  const input=document.getElementById('chat-input');
  const nachricht=input.value.trim();
  if (!nachricht) return;
  input.value='';
  chatVerlauf.push({ role:'user', content:nachricht });
  renderChatVerlauf();
  try {
    const antwort=await geminiAnfrage(nachricht, chatVerlauf.slice(0,-1).slice(-18));
    chatVerlauf.push({ role:'assistant', content:antwort });
  } catch(err) {
    chatVerlauf.push({ role:'assistant', content:`⚠️ Fehler: ${err.message}` });
  }
  renderChatVerlauf();
}

function renderChatVerlauf() {
  const verlaufDiv=document.getElementById('chat-verlauf');
  if (chatVerlauf.length===0) {
    verlaufDiv.innerHTML='<p style="color:var(--text-soft);font-size:.85rem;text-align:center;padding:20px">Stelle eine Frage zur Sozialen Arbeit…</p>';
    return;
  }
  verlaufDiv.innerHTML=chatVerlauf.map(msg=>`
    <div class="chat-msg ${msg.role==='user'?'user':'ki'}">
      ${msg.role==='user'?escapeHTML(msg.content):renderMarkdown(msg.content)}
    </div>`).join('');
  verlaufDiv.scrollTop=verlaufDiv.scrollHeight;
}

function chatLeeren() { chatVerlauf=[]; renderChatVerlauf(); }

async function kopiereText(elementId) {
  const el=document.getElementById(elementId);
  try { await navigator.clipboard.writeText(el.innerText||el.textContent); alert('Text kopiert! 📋'); }
  catch { alert('Bitte manuell kopieren (Strg+A, Strg+C).'); }
}

document.getElementById('formul-text')?.addEventListener('input', function() {
  document.getElementById('formul-count').textContent=`${this.value.length} / 3000`;
});

// ── NETZWERK ───────────────────────────────────────────────────────────────
const LERNGRUPPEN = [
  { name:'Kinder- und Jugendhilfe Studis', members:34, icon:'👶', topic:'SGB VIII, Fallarbeit, Praktika' },
  { name:'Sozialrecht & SGB',              members:22, icon:'⚖️', topic:'Sozialgesetzbücher, Leistungsansprüche' },
  { name:'Sucht & Drogen',                 members:18, icon:'🔵', topic:'Suchtberatung, Harm Reduction, MI' },
  { name:'Wissenschaftliches Schreiben',   members:41, icon:'✍️', topic:'Hausarbeiten, Bachelorarbeit, APA' }
];

const MENTOREN = [
  { name:'Prof. Dr. Müller',       fach:'Sozialrecht & Sozialpolitik', emoji:'👨‍🏫', verfuegbar:true  },
  { name:'Dipl. Soz.päd. Schmidt', fach:'Kinder- und Jugendhilfe',    emoji:'👩‍🏫', verfuegbar:true  },
  { name:'Prof. Dr. Wagner',       fach:'Sozialarbeitswissenschaft',   emoji:'🧑‍🏫', verfuegbar:false },
  { name:'M.A. Richter',           fach:'Sucht & Gesundheit',         emoji:'👩‍⚕️', verfuegbar:true  }
];

function loadGroups() {
  document.getElementById('groups-container').innerHTML = LERNGRUPPEN.map(g => `
    <div class="group-card">
      <div class="group-icon">${g.icon}</div>
      <div class="group-info"><h4>${escapeHTML(g.name)}</h4><p>${g.members} Mitglieder · ${escapeHTML(g.topic)}</p></div>
      <button class="join-btn">Beitreten</button>
    </div>`).join('');
}

function loadMentors() {
  document.getElementById('mentors-container').innerHTML = MENTOREN.map(m => `
    <div class="mentor-card">
      <div class="mentor-emoji">${m.emoji}</div>
      <div class="mentor-info">
        <h4>${escapeHTML(m.name)}</h4><p>${escapeHTML(m.fach)}</p>
        <p class="mentor-status ${m.verfuegbar?'gruen':'rot'}">${m.verfuegbar?'● Verfügbar':'● Nicht verfügbar'}</p>
      </div>
      <button class="contact-btn" ${!m.verfuegbar?'disabled':''} onclick="${m.verfuegbar?`kontaktMentor('${escapeHTML(m.name)}')`:''}">${m.verfuegbar?'Kontakt':'N/A'}</button>
    </div>`).join('');
}

function kontaktMentor(name) { alert(`Kontaktanfrage an ${name} gesendet! ✉️`); }

// ── RESSOURCEN ─────────────────────────────────────────────────────────────
const RESSOURCEN = [
  { icon:'🏛️', name:'DBSH',         desc:'Deutscher Berufsverband – Ethikkodex, Fachpublikationen',      link:'https://www.dbsh.de' },
  { icon:'📖', name:'SSOAR',        desc:'Kostenlose Open-Access-Literatur zu Sozialwissenschaften',       link:'https://www.ssoar.info' },
  { icon:'🔬', name:'OpenAlex',     desc:'200 Mio+ wissenschaftliche Werke kostenlos durchsuchen',         link:'https://openalex.org' },
  { icon:'🌐', name:'socialnet.de', desc:'Fachinformationen, Stellenmarkt und Literaturtipps SA',          link:'https://www.socialnet.de' },
  { icon:'📚', name:'FIS Bildung',  desc:'Fachinformationssystem Bildung – kostenlose Literaturdatenbank', link:'https://www.fachportal-paedagogik.de/fis_bildung' },
  { icon:'🏥', name:'BZgA',         desc:'Bundeszentrale für gesundheitliche Aufklärung – Sucht, Gesundheit',link:'https://www.bzga.de' }
];

function loadResources() {
  document.getElementById('resources-grid').innerHTML = RESSOURCEN.map(r => `
    <div class="resource-card">
      <div class="res-icon">${r.icon}</div>
      <h4>${escapeHTML(r.name)}</h4>
      <p>${escapeHTML(r.desc)}</p>
      <a href="${escapeHTML(r.link)}" target="_blank" rel="noopener">Besuchen ↗</a>
    </div>`).join('');
}

// ── INITIALISIERUNG ─────────────────────────────────────────────────────────
window.addEventListener('load', () => {
  updateTimerDisplay();
  renderChatVerlauf();
  const hash=window.location.hash.replace('#','');
  const gueltigeTabs=['bibliothek','datenbanken','fallstudien','tools','ki','netzwerk','ressourcen'];
  showTab(gueltigeTabs.includes(hash) ? hash : 'bibliothek');
});
