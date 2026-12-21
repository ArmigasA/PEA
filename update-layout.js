function arrangeUpdates() {
  if (document.body?.dataset.cmsPage !== 'actualizacion') return;
  const main = document.querySelector('main');
  const notifications = main?.querySelector('#notification-register');
  if (!notifications) return;
  let layout = main.querySelector('.updates-layout');
  if (!layout) {
    layout = document.createElement('div'); layout.className = 'updates-layout';
    notifications.before(layout);
    const archive = document.createElement('section'); archive.className = 'update-archive';
    const heading = document.createElement('h2'); heading.textContent = 'Registro de Actualizaciones';
    const list = document.createElement('div'); list.className = 'update-register-list';
    archive.append(heading, list); layout.append(notifications, archive);
  }
  const list = layout.querySelector('.update-register-list');
  if (list) for (const card of main.querySelectorAll('.update-card')) {
    if (card.parentElement !== list) list.append(card);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrangeUpdates, {once:true});
else arrangeUpdates();
document.addEventListener('pea-page-content-ready', arrangeUpdates);
