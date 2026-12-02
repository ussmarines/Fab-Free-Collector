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
    dataDisclosureTitle: 'Requêtes uniquement vers Fab', dataDisclosure: 'Utilise votre session Fab existante. Les cookies et le jeton CSRF de Fab vont uniquement à Fab. Les données de ressources, de possession et de progression sont enregistrées localement ; rien n’est envoyé au mainteneur.', privacyLink: 'Politique de confidentialité (anglais)',
    start: 'Démarrer la collecte', restart: 'Nouvelle recherche', pause: 'Mettre en pause', resume: 'Reprendre', stop: 'Arrêter', busy: 'Un instant…',
    startHint: 'La collecte commence uniquement à votre demande.', activeHint: 'Vous pouvez mettre en pause ou arrêter à tout moment.',
    pausedHint: 'Reprenez quand vous le souhaitez. Votre progression est conservée.', stoppedHint: 'Collecte arrêtée. Aucune reprise automatique.',
    progressTitle: 'Votre collecte', progressLabel: 'Progression de la collecte', confirmed: 'Ajouts confirmés', owned: 'Déjà possédés', pending: 'À traiter', skipped: 'Ignorés',
    reportTitle: 'Gardez une trace.', reportDescription: 'Exportez le bilan disponible, même pendant une collecte.',
    privacy: 'Votre progression reste dans ce navigateur. Aucun identifiant à saisir ici.', independent: 'Outil indépendant, non affilié à Fab, Epic Games ou Quixel.', supportProject: 'Soutenir le projet',
    retry: 'Réessayer', fabPause: 'Pause demandée par Fab', noSearch: 'Aucune recherche lancée', scanned: 'ressources examinées', processed: 'traitées',
    updated: 'Mis à jour à', resumeAt: 'Reprise au plus tôt à', waitingNow: 'Délai minimal écoulé. Attente du prochain réveil du navigateur…',
    retrying: 'Nouvelle tentative', autoRetry: 'Reprise automatique prévue', automaticWait: 'La collecte continuera automatiquement après ce délai minimal, dès que le navigateur pourra l’exécuter. Vous pouvez la mettre en pause ou l’arrêter.',
    networkWait: 'La connexion à Fab a été interrompue. L’extension réessaiera automatiquement.', serverWait: 'Fab est momentanément indisponible. L’extension réessaiera automatiquement.',
    temporaryWait: 'Un problème temporaire retarde la collecte. Une nouvelle tentative est prévue.', queueWait: 'Les ressources restantes attendent une vérification ou une nouvelle tentative programmée.',
    queueWaitTitle: 'Vérifications programmées', retryAttempt: 'Tentative automatique', retryLimit: 'maximum', waitEndsAt: 'Fin du délai à', manualWait: 'Aucune reprise automatique. Cliquez sur « Reprendre » pour continuer ; les délais restants seront respectés.',
    noAutomaticResume: 'Aucune reprise automatique.', failedWhileRunning: 'La collecte continue avec les autres ressources.',
    needsReviewTitle: 'Des ressources restent à vérifier.', needsReviewDescription: 'Le traitement automatique a laissé des ressources non résolues. Exportez le bilan pour les vérifier ; la collecte ne reprendra pas sans votre intervention.',
    reviewTitle: 'Récapitulatif de la collecte', reviewIntro: 'Retrouvez ici les ressources qui n’ont pas été ajoutées et les actions restantes. Les ajouts confirmés sont comptés séparément.', failedLabel: 'À vérifier', reviewPages: 'Pages du récapitulatif',
    reviewLoading: 'Chargement des ressources à vérifier…', reviewError: 'Le récapitulatif n’a pas pu être chargé. Réessayez.', reviewEmpty: 'Aucune ressource non ajoutée n’est enregistrée dans ce bilan.',
    reviewPrevious: 'Précédent', reviewNext: 'Suivant', reviewOpen: 'Ouvrir sur Fab', reviewNoLink: 'Lien Fab indisponible', reviewUntitled: 'Ressource sans titre', reviewRange: 'Ressources',
    reviewStatus: { skipped: 'Ignorée', failed: 'À vérifier', pending: 'En attente', verifying: 'Confirmation en attente', unknown: 'À vérifier' },
    reviewReasons: { BUNDLE_REQUIRES_SITE_FLOW: 'Pack : terminez les étapes directement sur Fab.', PROMOTION_REQUIRES_SITE_FLOW: 'Promotion temporairement gratuite : terminez les étapes directement sur Fab.',
      NO_FREE_OFFER: 'Aucune offre gratuite vérifiée n’était disponible.', NOT_IN_VERIFIED_CATALOG: 'Cette ressource n’apparaît plus dans le catalogue vérifié.',
      ACQUISITION_UNCONFIRMED: 'L’ajout n’a pas pu être confirmé après les tentatives automatiques.', WRITE_UNCERTAIN: 'Le dernier ajout doit encore être confirmé dans votre bibliothèque.' },
    reviewPending: 'Attend son traitement ou une nouvelle tentative programmée.', reviewVerifying: 'La présence dans votre bibliothèque reste à confirmer.', reviewUnknown: 'Consultez cette ressource sur Fab avant toute nouvelle action.',
    exportsSuccess: 'Bilan exporté.', exportEmpty: 'Le bilan ne contient encore aucune ressource.', failed: 'ressource(s) en erreur. Consultez le bilan exporté.',
    skippedHelp: 'Les ressources ignorées n’ont pas été ajoutées. Exportez le bilan pour consulter chaque raison. Les packs et les promotions temporairement gratuites nécessitent le parcours propre au site Fab.',
    completeWithSkippedTitle: 'Collecte terminée, ressources ignorées.', completeWithSkippedDescription: 'Le traitement automatique est terminé. Consultez les exclusions du bilan avant de terminer les éventuelles étapes sur Fab.',
    unknownError: 'La collecte a rencontré un problème.', unknownHelp: 'Consultez le bilan, puis relancez une recherche si nécessaire.',
    connectionError: 'Impossible de joindre l’extension. Rechargez cette page ou réessayez.',
    phases: { idle: 'Prête', scanning: 'Recherche', collecting: 'En cours', paused: 'En pause', waiting: 'En attente', complete: 'Terminée', error: 'À vérifier', stopped: 'Arrêtée' },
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
      UNRESOLVED_ITEMS: ['Des ressources restent à vérifier.', 'Les tentatives automatiques sont terminées. Exportez le bilan et vérifiez les ressources concernées sur Fab avant de reprendre explicitement.'],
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
    dataDisclosureTitle: 'Fab-only requests', dataDisclosure: 'Uses your existing Fab session. Cookies and Fab’s CSRF token go only to Fab. Resource, ownership and progress data are saved locally; none is sent to the maintainer.', privacyLink: 'Privacy policy (English)',
    startHint: 'Collection only starts when you ask.', activeHint: 'You can pause or stop at any time.', pausedHint: 'Resume when you’re ready. Your progress is saved.', stoppedHint: 'Collection stopped. It will not resume automatically.',
    progressTitle: 'Your collection', progressLabel: 'Collection progress', confirmed: 'Confirmed additions', owned: 'Already owned', pending: 'To process', skipped: 'Skipped',
    reportTitle: 'Keep a record.', reportDescription: 'Export the available report, even while collecting.',
    privacy: 'Your progress stays in this browser. No credentials to enter here.', independent: 'Independent tool, not affiliated with Fab, Epic Games or Quixel.', supportProject: 'Support the project',
    retry: 'Try again', fabPause: 'Fab requested a pause', noSearch: 'No search started', scanned: 'resources checked', processed: 'processed', updated: 'Updated at',
    resumeAt: 'Resumes no earlier than', waitingNow: 'Minimum wait elapsed. Waiting for the next browser wake…', exportsSuccess: 'Report exported.', exportEmpty: 'The report has no resources yet.',
    retrying: 'Retrying', autoRetry: 'Automatic retry scheduled', automaticWait: 'Collection will continue automatically after this minimum wait, when the browser can run it. You can pause or stop it.',
    networkWait: 'The connection to Fab was interrupted. The extension will retry automatically.', serverWait: 'Fab is temporarily unavailable. The extension will retry automatically.',
    temporaryWait: 'A temporary issue delayed collection. Another attempt is scheduled.', queueWait: 'The remaining resources are waiting for ownership checks or scheduled retries.',
    queueWaitTitle: 'Scheduled checks', retryAttempt: 'Automatic retry', retryLimit: 'maximum', waitEndsAt: 'Wait ends at', manualWait: 'No automatic resume. Select “Resume” to continue; any remaining waits will still apply.',
    noAutomaticResume: 'No automatic resume.', failedWhileRunning: 'Collection continues with the other resources.',
    needsReviewTitle: 'Some resources need review.', needsReviewDescription: 'Automatic processing left unresolved resources. Export the report to review them; collection will not continue without your action.',
    reviewTitle: 'Collection recap', reviewIntro: 'Review resources that were not added and any remaining steps. Confirmed additions are counted separately.', failedLabel: 'Needs review', reviewPages: 'Collection recap pages',
    reviewLoading: 'Loading resources to review…', reviewError: 'The recap could not be loaded. Try again.', reviewEmpty: 'No unacquired resources are recorded in this report.',
    reviewPrevious: 'Previous', reviewNext: 'Next', reviewOpen: 'Open on Fab', reviewNoLink: 'Fab link unavailable', reviewUntitled: 'Untitled resource', reviewRange: 'Resources',
    reviewStatus: { skipped: 'Skipped', failed: 'Needs review', pending: 'Pending', verifying: 'Awaiting confirmation', unknown: 'Needs review' },
    reviewReasons: { BUNDLE_REQUIRES_SITE_FLOW: 'Bundle: complete the remaining steps directly on Fab.', PROMOTION_REQUIRES_SITE_FLOW: 'Temporarily free promotion: complete the remaining steps directly on Fab.',
      NO_FREE_OFFER: 'No verified free offer was available.', NOT_IN_VERIFIED_CATALOG: 'This resource is no longer in the verified catalog.',
      ACQUISITION_UNCONFIRMED: 'The addition could not be confirmed after automatic attempts.', WRITE_UNCERTAIN: 'The last addition still needs ownership confirmation.' },
    reviewPending: 'Waiting for processing or a scheduled retry.', reviewVerifying: 'Ownership in your library still needs to be confirmed.', reviewUnknown: 'Review this resource on Fab before taking another action.',
    failed: 'resource(s) need attention. See the exported report.', unknownError: 'Collection encountered a problem.', unknownHelp: 'Check the report, then run a new search if needed.',
    skippedHelp: 'Skipped resources were not added. Export the report to review each reason. Bundles and temporarily free promotions require Fab’s own site flow.',
    completeWithSkippedTitle: 'Run finished with skipped resources.', completeWithSkippedDescription: 'Automatic processing has ended. Review the skipped resources in the report before completing any steps on Fab.',
    connectionError: 'Could not reach the extension. Reload this page or try again.',
    phases: { idle: 'Ready', scanning: 'Searching', collecting: 'Collecting', paused: 'Paused', waiting: 'Waiting', complete: 'Complete', error: 'Needs attention', stopped: 'Stopped' },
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
      UNRESOLVED_ITEMS: ['Some resources need review.', 'Automatic attempts have finished. Export the report and check the affected resources on Fab before explicitly resuming.'],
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
const reviewPhases = new Set(['complete', 'error', 'paused', 'stopped']);
let reviewSignature = '', reviewOffset = 0, reviewLoading = false, reviewHasMore = false, reviewRequest = 0;
const $ = id => document.getElementById(id);
const t = key => copy[locale][key];
const number = value => new Intl.NumberFormat(locale).format(value);

export function normalizeState(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const count = key => Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(Number(source[key]) || 0)));
  return { ...source, phase: phases.has(source.phase) ? source.phase : 'idle', scope: source.scope === 'all' ? 'all' : 'quixel',
    total: count('total'), scanned: count('scanned'), confirmed: count('confirmed'), alreadyOwned: count('alreadyOwned'),
    pending: count('pending'), skipped: count('skipped'), failed: count('failed'), verifying: count('verifying'), retryAttempts: count('retryAttempts'),
    retryUntil: timestamp(source.retryUntil), retryReason: typeof source.retryReason === 'string' ? source.retryReason : null,
    canResume: typeof source.canResume === 'boolean' ? source.canResume : ['paused', 'error'].includes(source.phase) };
}

export function primaryCommand(state) {
  if (activePhases.has(state.phase)) return 'FFC_PAUSE';
  if (state.canResume || state.phase === 'paused') return 'FFC_RESUME';
  return 'FFC_START';
}

export function progressCopy(state, language = locale) {
  const dictionary = copy[language === 'en' ? 'en' : 'fr'];
  if (state.phase === 'error' && state.failed > 0) return { title: dictionary.needsReviewTitle, description: dictionary.needsReviewDescription };
  if (state.phase === 'waiting') {
    const wait = waitInfo(state, Date.now(), language);
    return { title: wait.title, description: wait.description };
  }
  if (state.phase === 'complete' && state.skipped > 0) return {
    title: dictionary.completeWithSkippedTitle,
    description: dictionary.completeWithSkippedDescription
  };
  return { title: dictionary.titles[state.phase] ?? dictionary.titles.idle,
    description: dictionary.descriptions[state.phase] ?? dictionary.descriptions.idle };
}

export function reviewRecord(record, language = locale) {
  const dictionary = copy[language === 'en' ? 'en' : 'fr'];
  const source = record && typeof record === 'object' ? record : {};
  const status = ['skipped', 'failed', 'pending', 'verifying'].includes(source.status) ? source.status : 'unknown';
  const uid = typeof source.uid === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(source.uid) ? source.uid.toLowerCase() : null;
  return { title: typeof source.title === 'string' && source.title ? source.title.slice(0, 500) : dictionary.reviewUntitled,
    status, label: dictionary.reviewStatus[status],
    reason: Object.hasOwn(dictionary.reviewReasons, source.reason) ? dictionary.reviewReasons[source.reason]
      : status === 'pending' ? dictionary.reviewPending : status === 'verifying' ? dictionary.reviewVerifying : dictionary.reviewUnknown,
    url: uid ? `https://www.fab.com/${source.reason === 'BUNDLE_REQUIRES_SITE_FLOW' ? 'bundles' : 'listings'}/${uid}` : null };
}

export function reviewPageInfo(offset, count, hasMore) {
  const safeOffset = Math.min(Number.MAX_SAFE_INTEGER - 50, Math.max(0, Math.trunc(Number(offset) || 0)));
  const safeCount = Math.min(50, Math.max(0, Math.trunc(Number(count) || 0)));
  return { offset: safeOffset, start: safeCount ? safeOffset + 1 : 0, end: safeCount ? safeOffset + safeCount : 0,
    previousOffset: Math.max(0, safeOffset - 50), nextOffset: safeOffset + 50,
    canPrevious: safeOffset > 0, canNext: hasMore === true && safeCount > 0 };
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

export function waitInfo(rawState, now = Date.now(), language = locale) {
  const state = normalizeState(rawState), dictionary = copy[language === 'en' ? 'en' : 'fr'];
  const serverUntil = timestamp(state.cooldownUntil), retryUntil = timestamp(state.retryUntil);
  const until = Math.max(serverUntil, retryUntil, timestamp(state.nextRunAt));
  const active = activePhases.has(state.phase);
  const serverWait = serverUntil > now;
  const retryWait = retryUntil > now;
  const visible = state.phase === 'waiting' || (['paused', 'stopped', 'error'].includes(state.phase)
    && (until > now || state.retryAttempts > 0)) || (active && (serverWait || retryWait));
  const automatic = active && visible;
  let title = dictionary.queueWaitTitle, description = dictionary.queueWait, kind = 'queue';
  if (!automatic) {
    title = dictionary.phases[state.phase]; description = dictionary.manualWait; kind = 'manual';
  } else if (serverWait && serverUntil >= retryUntil) {
    title = dictionary.fabPause; description = dictionary.automaticWait; kind = 'server';
  } else if (state.retryReason === 'ITEM_RETRY_WAIT') {
    title = dictionary.queueWaitTitle; description = dictionary.queueWait; kind = 'queue';
  } else if (retryWait || state.retryAttempts > 0) {
    title = dictionary.autoRetry; kind = 'retry';
    description = ['NETWORK_ERROR', 'REQUEST_TIMEOUT', 'TRANSPORT_ERROR'].includes(state.retryReason) ? dictionary.networkWait
      : /^HTTP_5\d\d$/.test(state.retryReason ?? '') ? dictionary.serverWait : dictionary.temporaryWait;
  }
  const attempts = state.retryAttempts > 0 ? `${dictionary.retryAttempt} ${new Intl.NumberFormat(language).format(state.retryAttempts)} / 6 (${dictionary.retryLimit})` : '';
  return { visible, automatic, kind, until, title, description, attempts,
    countdown: until > now ? formatDuration(until - now) : automatic ? dictionary.waitingNow : dictionary.noAutomaticResume,
    timeLabel: automatic ? dictionary.resumeAt : dictionary.waitEndsAt };
}

function renderCountdown() {
  const wait = waitInfo(currentState);
  $('countdown-panel').hidden = !wait.visible;
  $('countdown-panel').dataset.kind = wait.kind;
  $('countdown-title').textContent = wait.title;
  $('wait-description').textContent = wait.description;
  $('retry-attempts').hidden = !wait.attempts;
  $('retry-attempts').textContent = wait.attempts;
  $('countdown').textContent = wait.countdown;
  $('resume-at').textContent = wait.until > Date.now() ? `${wait.timeLabel} ${localTime(wait.until)}` : '';
  if (!busy) $('primary-action').disabled = !hasRuntime || !connected;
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
    SELLER_CHANGED: 'SCHEMA_INCOMPLETE', SELLER_MISMATCH: 'SCHEMA_INCOMPLETE',
    STORAGE_QUOTA: 'STORAGE_FAILURE', STORAGE_BLOCKED: 'STORAGE_FAILURE', CHECKPOINT_STEP: 'CHECKPOINT_VERSION',
    INVALID_COMMAND: 'ENDPOINT_BLOCKED', INVALID_SCOPE: 'ENDPOINT_BLOCKED', SCOPE_INVALID: 'ENDPOINT_BLOCKED', INIT_REQUIRED: 'CHECKPOINT_VERSION', TRANSPORT_REQUIRED: 'ENDPOINT_BLOCKED' };
  if (typeof code === 'string' && (code.startsWith('INVALID_') || code.startsWith('FREE_FILTER_'))) return dictionary.errors.ENDPOINT_BLOCKED;
  const key = aliases[code] ?? code;
  return Object.hasOwn(dictionary.errors, key) ? dictionary.errors[key] : [dictionary.unknownError, dictionary.unknownHelp];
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
  const wait = waitInfo(state);
  $('phase').textContent = phase === 'waiting' && wait.kind === 'retry' ? t('retrying') : copy[locale].phases[phase];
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
  $('failed-note').textContent = `${number(state.failed)} ${t('failed')}${active ? ` ${t('failedWhileRunning')}` : ''}`;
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
  const nextAnnouncement = `${copy[locale].phases[phase]}. ${t('confirmed')} : ${number(state.confirmed)}.${wait.visible ? ` ${wait.title}. ${wait.attempts}` : ''}`;
  if (nextAnnouncement !== announcement) { $('status-announcement').textContent = nextAnnouncement; announcement = nextAnnouncement; }
  renderCountdown();
  updateReview(state);
  return state;
}

function renderReviewRecords(records) {
  const list = $('review-list');
  list.replaceChildren();
  for (const raw of records.slice(0, 50)) {
    const record = reviewRecord(raw);
    const row = document.createElement('li'); row.className = 'review-row';
    const content = document.createElement('div'); content.className = 'review-row-content';
    const title = document.createElement('h3'); title.textContent = record.title;
    const status = document.createElement('span'); status.className = 'review-row-status'; status.textContent = record.label;
    const reason = document.createElement('p'); reason.textContent = record.reason;
    content.append(title, status, reason);
    if (record.url) {
      const link = document.createElement('a'); link.className = 'review-link'; link.href = record.url;
      link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = t('reviewOpen');
      row.append(content, link);
    } else {
      const missing = document.createElement('span'); missing.className = 'review-link-missing'; missing.textContent = t('reviewNoLink');
      row.append(content, missing);
    }
    list.append(row);
  }
}

function setReviewLoading(loading) {
  reviewLoading = loading;
  $('review-section').setAttribute('aria-busy', String(loading));
  $('review-list').hidden = loading;
  $('review-loading').hidden = !loading;
  $('review-previous').disabled = loading || reviewOffset === 0;
  $('review-next').disabled = loading || !reviewHasMore;
  $('review-retry').disabled = loading;
}

async function loadReview(offset = 0) {
  const request = ++reviewRequest;
  reviewOffset = reviewPageInfo(offset, 0, false).offset;
  setReviewLoading(true);
  $('review-error').hidden = true;
  $('review-empty').hidden = true;
  try {
    const response = await sendMessage({ type: 'FFC_REVIEW', offset: reviewOffset, limit: 50 });
    if (request !== reviewRequest || !reviewPhases.has(currentState.phase)) return;
    if (!response?.ok || !Array.isArray(response.report?.records)) throw new Error('REVIEW_UNAVAILABLE');
    if (response.report.records.some(record => !record || typeof record !== 'object' || Array.isArray(record))) throw new Error('REVIEW_SCHEMA');
    const records = response.report.records.slice(0, 50).filter(record => !['added', 'alreadyOwned'].includes(record.status));
    renderReviewRecords(records);
    reviewHasMore = response.report.hasMore === true;
    const page = reviewPageInfo(reviewOffset, records.length, reviewHasMore);
    reviewHasMore = page.canNext;
    $('review-range').textContent = records.length ? `${t('reviewRange')} ${number(page.start)}–${number(page.end)}` : '';
    $('review-empty').hidden = records.length > 0;
  } catch {
    if (request !== reviewRequest) return;
    reviewHasMore = false;
    $('review-error').hidden = false;
    $('review-range').textContent = '';
    $('review-list').replaceChildren();
  } finally { if (request === reviewRequest) setReviewLoading(false); }
}

function updateReview(state) {
  const visible = reviewPhases.has(state.phase);
  $('review-section').hidden = !visible;
  for (const [id, value] of Object.entries({ 'review-added': state.confirmed, 'review-owned': state.alreadyOwned,
    'review-pending': state.pending, 'review-failed': state.failed, 'review-skipped': state.skipped })) $(id).textContent = number(value);
  if (!visible) {
    reviewSignature = ''; reviewRequest++;
    return;
  }
  const signature = [locale, state.phase, state.scope, state.total, state.confirmed, state.alreadyOwned, state.pending, state.failed, state.skipped, state.lastError].join('|');
  if (!busy && hasRuntime && connected && signature !== reviewSignature) {
    reviewSignature = signature;
    void loadReview(0);
  }
}

function applyLocale() {
  document.documentElement.lang = locale;
  $('locale').value = locale;
  $('locale').setAttribute('aria-label', t('language'));
  $('review-pagination').setAttribute('aria-label', t('reviewPages'));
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
  $('review-previous').addEventListener('click', () => { if (!reviewLoading) void loadReview(Math.max(0, reviewOffset - 50)); });
  $('review-next').addEventListener('click', () => { if (!reviewLoading && reviewHasMore) void loadReview(reviewOffset + 50); });
  $('review-retry').addEventListener('click', () => { if (!reviewLoading) void loadReview(reviewOffset); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  applyLocale();
  void refresh();
  setInterval(() => { if (!document.hidden) { renderCountdown(); void refresh(); } }, 2000);
}

if (typeof document !== 'undefined') initialize();
