const api = globalThis.browser ?? globalThis.chrome;
const hasRuntime = Boolean(api?.runtime?.sendMessage);
const phases = new Set(['idle', 'scanning', 'collecting', 'paused', 'waiting', 'complete', 'error', 'stopped']);
const activePhases = new Set(['scanning', 'collecting', 'waiting']);
const copy = {
  fr: {
    skip: 'Aller à la collecte', language: 'Langue', openFab: 'Ouvrir Fab',
    title: 'Votre prochaine collection commence ici.', intro: 'Retrouvez les ressources gratuites de Fab et ajoutez-les à votre bibliothèque, à votre rythme.',
    preview: 'Aperçu de l’interface seulement. Chargez l’extension dans votre navigateur pour démarrer une collecte.',
    selectionTitle: 'Que souhaitez-vous récupérer ?', scopeLegend: 'Ressources à rechercher', priority: 'Prioritaire',
    quixelDescription: 'Les ressources Quixel proposées gratuitement sur Fab.', allTitle: 'Tous les gratuits', allDescription: 'Toutes les ressources à 0, avec Quixel en premier.',
    sessionNote: 'Utilise votre session Fab dans ce navigateur. Connectez-vous sur Fab avant de démarrer.',
    priceNote: 'Uniquement les offres dont le prix est 0. Aucun achat payant.',
    start: 'Démarrer la collecte', restart: 'Nouvelle recherche', pause: 'Mettre en pause', resume: 'Reprendre', stop: 'Arrêter', busy: 'Un instant…',
    startHint: 'La collecte commence uniquement à votre demande.', activeHint: 'Vous pouvez mettre en pause ou arrêter à tout moment.',
    pausedHint: 'Reprenez quand vous le souhaitez. Votre progression est conservée.', stoppedHint: 'Collecte arrêtée. Aucune reprise automatique.',
    progressTitle: 'Votre collecte', progressLabel: 'Progression de la collecte', confirmed: 'Ajouts confirmés', owned: 'Déjà possédés', pending: 'À traiter', skipped: 'Ignorés',
    reportTitle: 'Gardez une trace.', reportDescription: 'Exportez le bilan disponible, même pendant une collecte.',
    privacy: 'Votre progression reste dans ce navigateur. Aucun identifiant à saisir ici.', independent: 'Outil indépendant, non affilié à Fab, Epic Games ou Quixel.', supportProject: 'Soutenir le projet',
    retry: 'Réessayer', fabPause: 'Pause demandée par Fab', noSearch: 'Aucune recherche lancée', scanned: 'ressources examinées', processed: 'traitées',
    updated: 'Mis à jour à', resumeAt: 'Reprise au plus tôt à', waitingNow: 'Le délai est écoulé. Vérification en cours…',
    exportsSuccess: 'Bilan exporté.', exportEmpty: 'Le bilan ne contient encore aucune ressource.', failed: 'ressource(s) en erreur. Consultez le bilan exporté.',
    skippedHelp: 'Les ressources ignorées n’ont pas été ajoutées. Exportez le bilan pour consulter chaque raison. Les packs et les promotions temporairement gratuites nécessitent le parcours propre au site Fab.',
    completeWithSkippedTitle: 'Collecte terminée, ressources ignorées.', completeWithSkippedDescription: 'Le traitement automatique est terminé. Consultez les exclusions du bilan avant de terminer les éventuelles étapes sur Fab.',
    unknownError: 'La collecte a rencontré un problème.', unknownHelp: 'Consultez le bilan, puis relancez une recherche si nécessaire.',
    connectionError: 'Impossible de joindre l’extension. Rechargez cette page ou réessayez.',
    phases: { idle: 'Prête', scanning: 'Recherche', collecting: 'En cours', paused: 'En pause', waiting: 'Délai Fab', complete: 'Terminée', error: 'À vérifier', stopped: 'Arrêtée' },
    titles: { idle: 'Tout est prêt.', scanning: 'Recherche des gratuits…', collecting: 'Votre bibliothèque s’agrandit.', paused: 'À votre rythme.', waiting: 'Un peu de patience.', complete: 'La collecte est terminée.', error: 'Une vérification est nécessaire.', stopped: 'La collecte est arrêtée.' },
    descriptions: {
      idle: 'Choisissez vos ressources, puis démarrez la recherche.', scanning: 'Les ressources éligibles sont identifiées avant leur ajout.',
      collecting: 'Seuls les ajouts confirmés par Fab sont comptabilisés.', paused: 'Votre progression est conservée. Aucun nouvel ajout n’est lancé pendant la pause.',
      waiting: 'Fab demande d’attendre. La collecte respecte ce délai avant de continuer.', complete: 'Le bilan est disponible ci-dessous. Vous pouvez relancer une recherche.',
      error: 'Les ajouts sont suspendus. Suivez les indications ci-dessous.', stopped: 'Aucune reprise automatique. Exportez le bilan ou reprenez explicitement la collecte.'
    },
    errors: {
      AUTH_REQUIRED: ['Connectez-vous sur Fab.', 'Ouvrez Fab, connectez-vous dans ce navigateur, puis reprenez la collecte.'],
      NOT_AUTHENTICATED: ['Connectez-vous sur Fab.', 'Ouvrez Fab, connectez-vous dans ce navigateur, puis reprenez la collecte.'],
      SCHEMA_INCOMPLETE: ['La réponse de Fab est incomplète.', 'La collecte est suspendue pour éviter un ajout incertain. Réessayez après une mise à jour de l’extension.'],
      UNSUPPORTED_SCHEMA: ['Le format de Fab a changé.', 'La collecte est suspendue. Une mise à jour de l’extension peut être nécessaire.'],
      FAB_TAB_REQUIRED: ['Ouvrez Fab dans ce navigateur.', 'Cliquez sur « Ouvrir Fab », puis connectez-vous avant de reprendre.'],
      FAB_TAB_REFRESH_REQUIRED: ['Actualisez l’onglet Fab.', 'Après l’installation de l’extension, actualisez manuellement votre onglet Fab, puis cliquez sur « Reprendre ».'],
      NETWORK_ERROR: ['Fab est momentanément inaccessible.', 'Vérifiez votre connexion, puis reprenez la collecte.'],
      RATE_LIMITED: ['Fab demande une pause.', 'Attendez la fin du délai indiqué avant de reprendre.'],
      AUTH_OR_ACCESS_403: ['Fab refuse l’accès.', 'Ouvrez Fab et vérifiez votre session et les éventuelles demandes de vérification avant de reprendre.'],
      ACCOUNT_CHANGED: ['Le compte Fab a changé.', 'Reconnectez le compte qui a démarré cette collecte avant de reprendre.'],
      CATALOG_INCOMPLETE: ['La recherche est incomplète.', 'Aucun ajout ne démarre tant que le catalogue n’est pas vérifié. Réessayez, ou exportez le bilan avant une nouvelle recherche.'],
      SCAN_REVALIDATION_REQUIRED: ['Le catalogue doit être revérifié.', 'Cliquez sur « Reprendre » pour relancer sa vérification complète. Les ajouts déjà confirmés et le délai demandé par Fab sont conservés.'],
      ACQUISITION_UNCONFIRMED: ['Un ajout reste non confirmé.', 'Consultez le bilan. Les ressources en erreur ne sont pas comptées comme ajoutées.'],
      STORAGE_FAILURE: ['La progression ne peut pas être enregistrée.', 'Vérifiez l’espace disponible et l’accès au stockage du navigateur, puis réessayez.'],
      STORAGE_CONFLICT: ['Une autre collecte a modifié la progression.', 'Rechargez cette page pour retrouver l’état enregistré avant de reprendre.'],
      CHECKPOINT_VERSION: ['La progression enregistrée n’est pas compatible.', 'Conservez votre bilan et vérifiez la version de l’extension avant de continuer.'],
      VALIDATION_EXPIRED: ['La vérification du prix a expiré.', 'La collecte s’est suspendue avant l’ajout. Reprenez pour vérifier de nouveau la ressource.'],
      RUN_EXISTS: ['Une collecte existe déjà.', 'Reprenez la collecte actuelle pour terminer les vérifications en attente.'],
      NOT_RESUMABLE: ['Cette collecte ne peut pas reprendre.', 'Actualisez son état. Une nouvelle recherche est possible lorsqu’aucun ajout n’attend de confirmation.'],
      ENDPOINT_BLOCKED: ['Une opération a été bloquée.', 'La collecte est suspendue. Vérifiez la version de l’extension avant de réessayer.']
    }
  },
  en: {
    skip: 'Skip to collection', language: 'Language', openFab: 'Open Fab',
    title: 'Your next collection starts here.', intro: 'Find free Fab resources and add them to your library, at your own pace.',
    preview: 'Interface preview only. Load the extension in your browser to start collecting.',
    selectionTitle: 'What would you like to collect?', scopeLegend: 'Resources to search', priority: 'Priority',
    quixelDescription: 'Quixel resources currently offered for free on Fab.', allTitle: 'All free resources', allDescription: 'Every resource priced at 0, starting with Quixel.',
    sessionNote: 'Uses your Fab session in this browser. Sign in on Fab before starting.',
    priceNote: 'Only offers priced at 0. No paid purchases.', start: 'Start collecting', restart: 'New search', pause: 'Pause collection', resume: 'Resume', stop: 'Stop', busy: 'One moment…',
    startHint: 'Collection only starts when you ask.', activeHint: 'You can pause or stop at any time.', pausedHint: 'Resume when you’re ready. Your progress is saved.', stoppedHint: 'Collection stopped. It will not resume automatically.',
    progressTitle: 'Your collection', progressLabel: 'Collection progress', confirmed: 'Confirmed additions', owned: 'Already owned', pending: 'To process', skipped: 'Skipped',
    reportTitle: 'Keep a record.', reportDescription: 'Export the available report, even while collecting.',
    privacy: 'Your progress stays in this browser. No credentials to enter here.', independent: 'Independent tool, not affiliated with Fab, Epic Games or Quixel.', supportProject: 'Support the project',
    retry: 'Try again', fabPause: 'Fab requested a pause', noSearch: 'No search started', scanned: 'resources checked', processed: 'processed', updated: 'Updated at',
    resumeAt: 'Resumes no earlier than', waitingNow: 'The wait is over. Checking status…', exportsSuccess: 'Report exported.', exportEmpty: 'The report has no resources yet.',
    failed: 'resource(s) need attention. See the exported report.', unknownError: 'Collection encountered a problem.', unknownHelp: 'Check the report, then run a new search if needed.',
    skippedHelp: 'Skipped resources were not added. Export the report to review each reason. Bundles and temporarily free promotions require Fab’s own site flow.',
    completeWithSkippedTitle: 'Run finished with skipped resources.', completeWithSkippedDescription: 'Automatic processing has ended. Review the skipped resources in the report before completing any steps on Fab.',
    connectionError: 'Could not reach the extension. Reload this page or try again.',
    phases: { idle: 'Ready', scanning: 'Searching', collecting: 'Collecting', paused: 'Paused', waiting: 'Fab cooldown', complete: 'Complete', error: 'Needs attention', stopped: 'Stopped' },
    titles: { idle: 'Ready when you are.', scanning: 'Finding free resources…', collecting: 'Growing your library.', paused: 'At your own pace.', waiting: 'Taking a short break.', complete: 'Collection complete.', error: 'Something needs checking.', stopped: 'Collection stopped.' },
    descriptions: {
      idle: 'Choose your resources, then start a search.', scanning: 'Eligible resources are identified before being added.',
      collecting: 'Only additions confirmed by Fab are counted.', paused: 'Your progress is saved. No new additions start while paused.',
      waiting: 'Fab asked us to wait. Collection respects this delay before continuing.', complete: 'Your report is available below. You can run another search.',
      error: 'Additions are suspended. Follow the guidance below.', stopped: 'It will not resume automatically. Export your report or explicitly resume collecting.'
    },
    errors: {
      AUTH_REQUIRED: ['Sign in on Fab.', 'Open Fab, sign in using this browser, then resume collecting.'],
      NOT_AUTHENTICATED: ['Sign in on Fab.', 'Open Fab, sign in using this browser, then resume collecting.'],
      SCHEMA_INCOMPLETE: ['Fab returned incomplete data.', 'Collection is suspended to avoid an uncertain addition. Try again after an extension update.'],
      UNSUPPORTED_SCHEMA: ['Fab’s data format has changed.', 'Collection is suspended. An extension update may be needed.'],
      FAB_TAB_REQUIRED: ['Open Fab in this browser.', 'Select “Open Fab”, then sign in before resuming.'],
      FAB_TAB_REFRESH_REQUIRED: ['Refresh the Fab tab.', 'After installing the extension, manually refresh your Fab tab, then select “Resume”.'],
      NETWORK_ERROR: ['Fab is temporarily unavailable.', 'Check your connection, then resume collecting.'],
      RATE_LIMITED: ['Fab requested a pause.', 'Wait until the displayed cooldown ends before resuming.'],
      AUTH_OR_ACCESS_403: ['Fab denied access.', 'Open Fab and check your session and any verification requests before resuming.'],
      ACCOUNT_CHANGED: ['The Fab account has changed.', 'Sign back in to the account that started this collection before resuming.'],
      CATALOG_INCOMPLETE: ['The search is incomplete.', 'No additions start until the catalog is verified. Try again, or export the report before a new search.'],
      SCAN_REVALIDATION_REQUIRED: ['The catalog needs to be checked again.', 'Select “Resume” to run a complete catalog check. Confirmed additions and Fab’s requested cooldown are preserved.'],
      ACQUISITION_UNCONFIRMED: ['An addition remains unconfirmed.', 'Check the report. Resources with errors are never counted as added.'],
      STORAGE_FAILURE: ['Progress could not be saved.', 'Check available space and browser storage access, then try again.'],
      STORAGE_CONFLICT: ['Another collection changed the saved progress.', 'Reload this page to load the saved state before resuming.'],
      CHECKPOINT_VERSION: ['The saved progress is incompatible.', 'Keep your report and check the extension version before continuing.'],
      VALIDATION_EXPIRED: ['The price check expired.', 'Collection was suspended before the addition. Resume to check the resource again.'],
      RUN_EXISTS: ['A collection already exists.', 'Resume the current collection to finish pending confirmations.'],
      NOT_RESUMABLE: ['This collection cannot resume.', 'Refresh its status. A new search is available when no addition awaits confirmation.'],
      ENDPOINT_BLOCKED: ['An operation was blocked.', 'Collection is suspended. Check the extension version before trying again.']
    }
  }
};

let locale = 'en';
try { if (typeof document !== 'undefined') locale = localStorage.getItem('ffc.locale') === 'fr' ? 'fr' : 'en'; } catch { /* Optional local preference. */ }
let currentState = normalizeState({});
let busy = false;
let exporting = false;
let connected = false;
let revision = 0;
let polling = false;
let announcement = '';
const $ = id => document.getElementById(id);
const t = key => copy[locale][key];
const number = value => new Intl.NumberFormat(locale).format(value);

export function normalizeState(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const count = key => Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(Number(source[key]) || 0)));
  return { ...source, phase: phases.has(source.phase) ? source.phase : 'idle', scope: source.scope === 'all' ? 'all' : 'quixel',
    total: count('total'), scanned: count('scanned'), confirmed: count('confirmed'), alreadyOwned: count('alreadyOwned'),
    pending: count('pending'), skipped: count('skipped'), failed: count('failed'), verifying: count('verifying'),
    canResume: typeof source.canResume === 'boolean' ? source.canResume : ['paused', 'error'].includes(source.phase) };
}

export function primaryCommand(state) {
  if (activePhases.has(state.phase)) return 'FFC_PAUSE';
  if (state.canResume || state.phase === 'paused') return 'FFC_RESUME';
  return 'FFC_START';
}

export function progressCopy(state, language = locale) {
  const dictionary = copy[language === 'en' ? 'en' : 'fr'];
  if (state.phase === 'complete' && state.skipped > 0) return {
    title: dictionary.completeWithSkippedTitle,
    description: dictionary.completeWithSkippedDescription
  };
  return { title: dictionary.titles[state.phase] ?? dictionary.titles.idle,
    description: dictionary.descriptions[state.phase] ?? dictionary.descriptions.idle };
}

export function formatDuration(milliseconds) {
  const seconds = Math.max(0, Math.ceil((Number(milliseconds) || 0) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function timestamp(value) {
  if (!value) return 0;
  const result = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(result) ? result : 0;
}

function localTime(value) {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value));
}

function cooldownEnd() { return Math.max(timestamp(currentState.cooldownUntil), timestamp(currentState.nextRunAt)); }

function renderCountdown() {
  const end = cooldownEnd();
  const visible = end > Date.now() && ['waiting', 'paused', 'error'].includes(currentState.phase);
  $('countdown-panel').hidden = !visible && currentState.phase !== 'waiting';
  $('countdown').textContent = end > Date.now() ? formatDuration(end - Date.now()) : t('waitingNow');
  $('resume-at').textContent = end ? `${t('resumeAt')} ${localTime(end)}` : '';
  if (end > Date.now() && ['paused', 'error'].includes(currentState.phase)) $('primary-action').disabled = true;
  else if (!busy) $('primary-action').disabled = !hasRuntime || !connected;
}

export function describeError(error, language = locale) {
  const dictionary = copy[language === 'en' ? 'en' : 'fr'];
  const code = typeof error === 'string' ? error : error?.code;
  const aliases = { AUTH_EXPIRED: 'AUTH_REQUIRED', UNAUTHENTICATED: 'AUTH_REQUIRED', LOGIN_REQUIRED: 'AUTH_REQUIRED', SESSION_REQUIRED: 'AUTH_REQUIRED',
    SIGN_IN_REQUIRED: 'AUTH_REQUIRED', AUTH_OR_ACCESS_401: 'AUTH_REQUIRED', CSRF_MISSING: 'AUTH_REQUIRED',
    INCOMPLETE_SCHEMA: 'SCHEMA_INCOMPLETE', SCHEMA_ERROR: 'SCHEMA_INCOMPLETE', INVALID_RESPONSE: 'SCHEMA_INCOMPLETE', TAB_REQUIRED: 'FAB_TAB_REQUIRED', NO_FAB_TAB: 'FAB_TAB_REQUIRED',
    REQUEST_TIMEOUT: 'NETWORK_ERROR', TRANSPORT_ERROR: 'NETWORK_ERROR',
    ACCOUNT_SCHEMA: 'SCHEMA_INCOMPLETE', BATCH_OWNERSHIP_SCHEMA: 'SCHEMA_INCOMPLETE', DETAIL_SCHEMA: 'SCHEMA_INCOMPLETE', LISTING_SCHEMA: 'SCHEMA_INCOMPLETE',
    OFFER_SCHEMA: 'SCHEMA_INCOMPLETE', OWNERSHIP_SCHEMA: 'SCHEMA_INCOMPLETE', PAGE_SCHEMA: 'SCHEMA_INCOMPLETE', PRICE_SCHEMA: 'SCHEMA_INCOMPLETE',
    RESPONSE_SCHEMA: 'SCHEMA_INCOMPLETE', UNEXPECTED_RESPONSE: 'SCHEMA_INCOMPLETE', RESPONSE_TOO_LARGE: 'SCHEMA_INCOMPLETE',
    CATALOG_TOTAL_SCHEMA: 'CATALOG_INCOMPLETE', CATALOG_TOTAL_UNAVAILABLE: 'CATALOG_INCOMPLETE', EMPTY_PAGE_WITH_CURSOR: 'CATALOG_INCOMPLETE',
    CURSOR_LOOP: 'CATALOG_INCOMPLETE', CATALOG_NO_PROGRESS: 'CATALOG_INCOMPLETE', SCAN_TOTAL_CHANGED: 'CATALOG_INCOMPLETE', INCOMPLETE_SCAN: 'CATALOG_INCOMPLETE',
    SELLER_CHANGED: 'SCHEMA_INCOMPLETE', SELLER_MISMATCH: 'SCHEMA_INCOMPLETE', UNRESOLVED_ITEMS: 'ACQUISITION_UNCONFIRMED',
    STORAGE_QUOTA: 'STORAGE_FAILURE', STORAGE_BLOCKED: 'STORAGE_FAILURE', CHECKPOINT_STEP: 'CHECKPOINT_VERSION',
    INVALID_COMMAND: 'ENDPOINT_BLOCKED', INVALID_SCOPE: 'ENDPOINT_BLOCKED', SCOPE_INVALID: 'ENDPOINT_BLOCKED', INIT_REQUIRED: 'CHECKPOINT_VERSION', TRANSPORT_REQUIRED: 'ENDPOINT_BLOCKED' };
  if (typeof code === 'string' && (code.startsWith('INVALID_') || code.startsWith('FREE_FILTER_'))) return dictionary.errors.ENDPOINT_BLOCKED;
  return dictionary.errors[aliases[code] ?? code] ?? [dictionary.unknownError, dictionary.unknownHelp];
}

export function render(rawState) {
  currentState = normalizeState(rawState);
  if (typeof document === 'undefined') return currentState;
  const state = currentState;
  const phase = state.phase;
  const active = activePhases.has(phase);
  const resumable = primaryCommand(state) === 'FFC_RESUME';
  const processed = state.confirmed + state.alreadyOwned + state.skipped + state.failed;
  const percent = state.total ? Math.min(100, Math.floor(processed / state.total * 100)) : 0;
  $('phase').textContent = copy[locale].phases[phase];
  $('phase').dataset.tone = phase === 'error' ? 'error' : phase === 'waiting' || phase === 'paused' ? 'waiting' : active || phase === 'complete' ? 'active' : 'neutral';
  const progressText = progressCopy(state);
  $('status-title').textContent = progressText.title;
  $('status-description').textContent = progressText.description;
  $('percentage').textContent = `${number(percent)} %`;
  $('percentage').hidden = phase === 'scanning';
  if (phase === 'scanning') $('progress').removeAttribute('value');
  else $('progress').value = percent;
  $('progress').textContent = `${number(percent)} %`;
  $('progress-detail').textContent = phase === 'idle' ? t('noSearch') : phase === 'scanning'
    ? `${number(state.scanned)} ${t('scanned')}` : `${number(processed)} / ${number(state.total)} ${t('processed')}`;
  $('updated').textContent = timestamp(state.lastUpdated) ? `${t('updated')} ${localTime(timestamp(state.lastUpdated))}` : '';
  $('confirmed').textContent = number(state.confirmed);
  $('already-owned').textContent = number(state.alreadyOwned);
  $('pending').textContent = number(state.pending);
  $('skipped').textContent = number(state.skipped);
  $('skipped-note').hidden = !state.skipped;
  $('skipped-note').textContent = t('skippedHelp');
  $('failed-note').hidden = !state.failed;
  $('failed-note').textContent = `${number(state.failed)} ${t('failed')}`;
  $('primary-label').textContent = busy ? t('busy') : active ? t('pause') : resumable ? t('resume') : ['complete', 'stopped'].includes(phase) ? t('restart') : t('start');
  $('primary-icon').hidden = active || resumable || busy;
  $('primary-action').disabled = busy || !hasRuntime || !connected;
  $('stop').hidden = !busy && !active && !resumable;
  $('stop').disabled = !hasRuntime || !connected;
  $('new-search').hidden = !resumable || state.verifying > 0;
  $('new-search').disabled = busy || !hasRuntime || !connected;
  $('scope-fieldset').disabled = busy || active || resumable;
  if (phase !== 'idle' || connected) {
    const choice = document.querySelector(`input[name="scope"][value="${state.scope}"]`);
    if (choice && (active || resumable)) choice.checked = true;
  }
  $('action-hint').textContent = phase === 'stopped' ? t('stoppedHint') : resumable ? t('pausedHint') : active ? t('activeHint') : t('startHint');
  $('state-error').hidden = phase !== 'error' && !state.lastError;
  const [title, description] = describeError(state.lastError);
  $('error-title').textContent = title;
  $('error-description').textContent = description;
  $('export-csv').disabled = !hasRuntime || !connected || exporting;
  $('export-json').disabled = !hasRuntime || !connected || exporting;
  const nextAnnouncement = `${copy[locale].phases[phase]}. ${t('confirmed')} : ${number(state.confirmed)}.`;
  if (nextAnnouncement !== announcement) { $('status-announcement').textContent = nextAnnouncement; announcement = nextAnnouncement; }
  renderCountdown();
  return state;
}

function applyLocale() {
  document.documentElement.lang = locale;
  $('locale').value = locale;
  $('locale').setAttribute('aria-label', t('language'));
  for (const element of document.querySelectorAll('[data-i18n]')) {
    const value = t(element.dataset.i18n);
    if (typeof value === 'string') element.textContent = value;
  }
  render(currentState);
}

function sendMessage(message) {
  if (!hasRuntime) return Promise.reject(new Error('RUNTIME_UNAVAILABLE'));
  if (globalThis.browser?.runtime) return Promise.resolve(api.runtime.sendMessage(message));
  return new Promise((resolve, reject) => {
    api.runtime.sendMessage(message, response => {
      const error = api.runtime.lastError;
      if (error) reject(new Error('RUNTIME_UNAVAILABLE'));
      else resolve(response);
    });
  });
}

function showConnectionError(error) {
  $('connection-error').hidden = false;
  $('connection-message').textContent = error && error !== 'RUNTIME_UNAVAILABLE'
    ? describeError(error).join(' ') : t('connectionError');
}

async function refresh() {
  if (!hasRuntime || document.hidden || polling || busy) return;
  polling = true;
  const requestRevision = revision;
  try {
    const response = await sendMessage({ type: 'FFC_STATUS' });
    if (requestRevision !== revision) return;
    if (!response?.ok || !response.state) throw new Error(response?.error ?? 'RUNTIME_UNAVAILABLE');
    connected = true;
    $('connection-error').hidden = true;
    render(response.state);
  } catch (error) {
    if (requestRevision !== revision) return;
    connected = false;
    showConnectionError(error.message);
    render(currentState);
  } finally { polling = false; }
}

async function command(type) {
  // Stop stays available while a command is pending. Its newer revision wins.
  if (busy && type !== 'FFC_STOP') return;
  const requestRevision = ++revision;
  busy = true;
  render(currentState);
  try {
    const scope = document.querySelector('input[name="scope"]:checked')?.value === 'all' ? 'all' : 'quixel';
    const response = await sendMessage(type === 'FFC_START' ? { type, scope } : { type });
    if (requestRevision !== revision) return;
    if (!response?.ok) throw new Error(response?.error ?? 'RUNTIME_UNAVAILABLE');
    connected = true;
    $('connection-error').hidden = true;
    if (response.state) currentState = normalizeState(response.state);
  } catch (error) {
    if (requestRevision === revision) showConnectionError(error.message);
  } finally {
    if (requestRevision === revision) { busy = false; render(currentState); }
  }
}

export function createCsv(records) {
  const rows = Array.isArray(records) ? records.filter(record => record && typeof record === 'object') : [];
  const keys = [...new Set(rows.flatMap(record => Object.keys(record)))];
  const escape = value => {
    let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    // CSV files may be opened in a spreadsheet; never let a cell become a formula.
    if (/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + [keys.map(escape).join(','), ...rows.map(row => keys.map(key => escape(row[key])).join(','))].join('\r\n');
}

async function exportReport(format) {
  if (exporting) return;
  exporting = true;
  $('export-feedback').textContent = '';
  render(currentState);
  try {
    const response = await sendMessage({ type: 'FFC_EXPORT' });
    if (!response?.ok || !response.report) throw new Error(response?.error ?? 'RUNTIME_UNAVAILABLE');
    const report = response.report;
    const content = format === 'csv' ? createCsv(report.records) : JSON.stringify(report, null, 2);
    const blob = new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `fab-free-collector-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('export-feedback').textContent = Array.isArray(report.records) && !report.records.length ? t('exportEmpty') : t('exportsSuccess');
  } catch (error) { showConnectionError(error.message); }
  finally { exporting = false; render(currentState); }
}

function initialize() {
  $('preview').hidden = hasRuntime;
  $('locale').addEventListener('change', event => {
    locale = event.target.value === 'fr' ? 'fr' : 'en';
    try { localStorage.setItem('ffc.locale', locale); } catch { /* The interface also works without storage. */ }
    applyLocale();
  });
  $('primary-action').addEventListener('click', () => {
    void command(primaryCommand(currentState));
  });
  $('stop').addEventListener('click', () => { void command('FFC_STOP'); });
  $('open-fab').disabled = !hasRuntime;
  $('open-fab').addEventListener('click', async () => {
    try {
      const response = await sendMessage({ type: 'FFC_OPEN_FAB' });
      if (!response?.ok) throw new Error(response?.error ?? 'RUNTIME_UNAVAILABLE');
    } catch (error) { showConnectionError(error.message); }
  });
  $('retry').addEventListener('click', () => {
    if (currentState.phase === 'error' && primaryCommand(currentState) === 'FFC_RESUME') void command('FFC_RESUME');
    else void refresh();
  });
  $('new-search').addEventListener('click', () => {
    const prompt = locale === 'en' ? 'Start a new search? The local report will be replaced. Export it first if you need it. Your Fab library will stay unchanged.'
      : 'Lancer une nouvelle recherche ? Le bilan local sera remplacé. Exportez-le d’abord si vous souhaitez le conserver. Votre bibliothèque Fab ne sera pas modifiée.';
    if (currentState.verifying === 0 && globalThis.confirm(prompt)) void command('FFC_START');
  });
  $('export-csv').addEventListener('click', () => { void exportReport('csv'); });
  $('export-json').addEventListener('click', () => { void exportReport('json'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  applyLocale();
  void refresh();
  setInterval(() => { if (!document.hidden) { renderCountdown(); void refresh(); } }, 2000);
}

if (typeof document !== 'undefined') initialize();
