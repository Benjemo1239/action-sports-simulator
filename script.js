const header = document.querySelector('[data-header]');
const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.main-nav');

const closeMenu = () => {
  navigation?.classList.remove('is-open');
  menuToggle?.setAttribute('aria-expanded', 'false');
  menuToggle?.setAttribute('aria-label', 'Menü öffnen');
};

menuToggle?.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  navigation?.classList.toggle('is-open', !isOpen);
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Menü öffnen' : 'Menü schließen');
});

navigation?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});

const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 24);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

const sports = {
  ski: {
    title: 'Ski',
    kicker: 'Alpine / Freeride',
    description: 'Die Skiwelt kombiniert präparierte Abfahrten mit freien Berglandschaften. Später kannst du Routes fahren, Tricks lernen und deine Ausrüstung verbessern.',
    features: ['Feste Abfahrten und Freeride-Gebiete', 'First- und Third-Person-Perspektive', 'Challenges, Tricks und Highscores']
  },
  mtb: {
    title: 'MTB',
    kicker: 'Trail / Bikepark',
    description: 'Die MTB-Welt bringt dich von technischen Trails in den Bikepark. Später kannst du Lines optimieren, Sprünge meistern und neue Ausrüstung freischalten.',
    features: ['Trails und Bikepark-Strecken', 'Freies Erkunden abgegrenzter Gebiete', 'Jumps, Tricks und Highscores']
  }
};

const dialog = document.querySelector('#sport-dialog');
const dialogTitle = document.querySelector('#dialog-title');
const dialogKicker = document.querySelector('#dialog-kicker');
const dialogDescription = document.querySelector('#dialog-description');
const dialogFeatures = document.querySelector('#dialog-features');
const saveSportButton = document.querySelector('#save-sport');
const toast = document.querySelector('#toast');
const storageKey = 'ass-preferred-sport';
let currentSport = null;
let toastTimer;

const closeDialog = () => {
  if (typeof dialog?.close === 'function') dialog.close();
  else dialog?.removeAttribute('open');
};

const showToast = (message) => {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
};

const getPreferredSport = () => {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
};

const applyPreferredSport = (sport) => {
  document.querySelectorAll('[data-sport-card]').forEach((card) => {
    const isPreferred = card.dataset.sportCard === sport;
    card.classList.toggle('is-preferred', isPreferred);
    const badge = card.querySelector('.preferred-badge');
    if (badge) badge.hidden = !isPreferred;
  });
};

const openSportDialog = (sport) => {
  const content = sports[sport];
  if (!content || !dialog) return;
  currentSport = sport;
  dialogTitle.textContent = content.title;
  dialogKicker.textContent = content.kicker;
  dialogDescription.textContent = content.description;
  dialogFeatures.replaceChildren(...content.features.map((feature) => {
    const item = document.createElement('li');
    item.textContent = feature;
    return item;
  }));
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
};

document.querySelectorAll('[data-sport]').forEach((button) => {
  button.addEventListener('click', () => openSportDialog(button.dataset.sport));
});

document.querySelectorAll('[data-close-dialog]').forEach((button) => {
  button.addEventListener('click', closeDialog);
});

dialog?.addEventListener('click', (event) => {
  const bounds = dialog.getBoundingClientRect();
  const inside = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
  if (!inside) closeDialog();
});

dialog?.addEventListener('close', () => {
  currentSport = null;
});

saveSportButton?.addEventListener('click', () => {
  if (!currentSport) return;
  const sport = sports[currentSport];
  try {
    window.localStorage.setItem(storageKey, currentSport);
  } catch {
    showToast('Die Auswahl konnte nicht gespeichert werden.');
    return;
  }
  applyPreferredSport(currentSport);
  closeDialog();
  showToast(`${sport.title} als Lieblingssportart gespeichert.`);
});

document.querySelectorAll('.sport-card').forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
  });
});

applyPreferredSport(getPreferredSport());
document.querySelectorAll('[data-year]').forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});
