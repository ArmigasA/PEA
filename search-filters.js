(() => {
  const form = document.querySelector('.site-search');
  if (!form) return;

  const input = form.querySelector('input[type="search"]');
  const results = form.querySelector('.search-results');
  const toggle = form.querySelector('.search-filter-toggle');
  const panel = form.querySelector('.search-filter-panel');
  const categorySelect = form.querySelector('[data-filter-category]');
  const topicSelect = form.querySelector('[data-filter-topic]');
  const detailWrap = form.querySelector('[data-filter-detail-wrap]');
  const detailSelect = form.querySelector('[data-filter-detail]');
  const levelInputs = [...form.querySelectorAll('[data-filter-level]')];
  const categories = {
    Lengua: ['Lenguaje', 'Ortografía', 'Lectura'],
    Matemáticas: ['Aritmética', 'Geometría', 'Álgebra', 'Topología'],
    Historia: ['Política', 'Económica', 'Social', 'Cultural', 'Mundial', 'Nacional'],
    Tecnología: ['Informática', 'Programación', 'Robótica'],
    Naturales: ['Física', 'Biología', 'Química', 'Geología']
  };
  const pages = [
    ['Inicio', './', []],
    ['Recursos Educativos', 'recursos/', []],
    ['Lengua', 'lenguaje/', ['Primario', 'Secundario', 'Lengua', ...categories.Lengua]],
    ['Matemáticas', 'matematicas/', ['Primario', 'Secundario', 'Matemáticas', ...categories.Matemáticas]],
    ['Historia', 'historia/', ['Primario', 'Secundario', 'Historia', ...categories.Historia, 'Anérica', 'África', 'Asia', 'Europa', 'Oceanía', 'Antártida', 'Argentina', 'Brasil', 'Chile', 'Uruguay', 'Imperio Armiguense']],
    ['Historia · Política', 'politica/', ['Primario', 'Secundario', 'Historia', 'Política', 'Anérica', 'Argentina', 'Imperio Armiguense']],
    ['Tecnología', 'tecnologia/', ['Primario', 'Secundario', 'Tecnología', ...categories.Tecnología]],
    ['Naturales', 'biologia/', ['Primario', 'Secundario', 'Naturales', ...categories.Naturales]],
    ['EDU+', 'educar/', []], ['INFO WEB', 'info/', []], ['Inventario', 'inventario/', []],
    ['Noticias', 'noticias/', []], ['Proyecto PEA', 'noticia-pea/', []], ['P.E.A', 'pea/', []],
    ['Términos y Condiciones', 'terminos/', []], ['Políticas de Privacidad', 'privacidad/', []],
    ['Actualización', 'actualizacion/', []], ['Créditos', 'creditos/', []]
  ];
  const normalize = value => String(value || '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const routes = window.PEALocalFiles
    ? pages.map(([title, url, tags]) => [title, url === './' ? 'index.html' : url.replace(/\/$/, '.html'), tags])
    : pages;
  let corpus = [];
  let ready = false;

  const loadPages = Promise.all(routes.map(async ([title, url, tags]) => {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const html = await response.text();
      const documentPage = new DOMParser().parseFromString(html, 'text/html');
      const main = documentPage.querySelector('main');
      return { title, url, tags, text: (main?.innerText || main?.textContent || '').replace(/\s+/g, ' ').trim() };
    } catch { return null; }
  })).then(async items => {
    corpus = items.filter(Boolean);
    try {
      const [{db},{collection,getDocs,doc,getDoc}]=await Promise.all([
        import('./firebase-config.js'),import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')
      ]);
      const pages=await getDocs(collection(db,'customPages'));
      const extra=await Promise.all(pages.docs.map(async page=>{
        const content=await getDoc(doc(db,'sitePages',page.id));
        const html=content.exists()?content.data().mainHtml:'';
        return {title:page.data().title,url:'pagina/?id='+encodeURIComponent(page.id),tags:[],text:new DOMParser().parseFromString(html,'text/html').body.textContent||''};
      }));
      corpus.push(...extra);
    } catch {}
    ready = true;
  });

  function updateTopics() {
    const topics = categories[categorySelect.value] || [];
    topicSelect.replaceChildren(new Option('Todos los temas', ''));
    topics.forEach(topic => topicSelect.add(new Option(topic, topic)));
    topicSelect.disabled = topics.length === 0;
    if (!topics.length) topicSelect.value = '';
    updateDetails();
  }

  function updateDetails() {
    const details = topicSelect.value === 'Mundial'
      ? ['Anérica', 'África', 'Asia', 'Europa', 'Oceanía', 'Antártida']
      : topicSelect.value === 'Nacional'
        ? ['Argentina', 'Brasil', 'Chile', 'Uruguay', 'Imperio Armiguense', 'Otros países']
        : [];
    detailWrap.hidden = details.length === 0;
    detailSelect.disabled = details.length === 0;
    detailSelect.replaceChildren(new Option(details.length ? 'Todos' : 'Selecciona un tema', ''));
    details.forEach(value => detailSelect.add(new Option(value, value)));
    if (!details.length) detailSelect.value = '';
  }

  function render() {
    const query = normalize(input.value.trim());
    const category = categorySelect.value;
    const topic = topicSelect.value;
    const detail = detailSelect.value;
    const levels = levelInputs.filter(item => item.checked).map(item => item.value);
    const matches = corpus.filter(page => {
      const tags = page.tags.map(normalize);
      if (category && !tags.includes(normalize(category))) return false;
      if (topic && !tags.includes(normalize(topic))) return false;
      if (detail && !tags.includes(normalize(detail))) return false;
      if (levels.length && !levels.some(level => tags.includes(normalize(level)))) return false;
      return !query || normalize(`${page.title} ${page.text} ${page.tags.join(' ')}`).includes(query);
    });
    results.replaceChildren();
    if (!query && !category && !topic && !detail && !levels.length) { results.hidden = true; return; }
    if (!ready) {
      const message = document.createElement('p'); message.className = 'search-result'; message.textContent = 'Cargando el índice de páginas…'; results.append(message); results.hidden = false; return;
    }
    if (!matches.length) {
      const message = document.createElement('p'); message.className = 'search-result'; message.textContent = 'No se encontraron artículos o temas con esos criterios.'; results.append(message); results.hidden = false; return;
    }
    matches.slice(0, 30).forEach(page => {
      const link = document.createElement('a'); link.className = 'search-result'; link.href = page.url;
      const title = document.createElement('strong'); title.textContent = page.title; link.append(title);
      const body = document.createElement('small');
      const textIndex = query ? normalize(page.text).indexOf(query) : -1;
      body.textContent = textIndex >= 0
        ? `…${page.text.slice(Math.max(0, textIndex - 55), textIndex + query.length + 95)}…`
        : (page.text.slice(0, 150) || 'Consulta esta sección del portal.');
      link.append(body);
      const tags = document.createElement('span'); tags.className = 'search-result-tags';
      page.tags.slice(0, 5).forEach(tag => { const chip = document.createElement('span'); chip.textContent = tag; tags.append(chip); });
      if (page.tags.length) link.append(tags);
      results.append(link);
    });
    results.hidden = false;
  }

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });
  categorySelect.addEventListener('change', () => { updateTopics(); render(); });
  topicSelect.addEventListener('change', () => { updateDetails(); render(); });
  detailSelect.addEventListener('change', render);
  levelInputs.forEach(item => item.addEventListener('change', render));
  form.querySelector('.search-filter-clear').addEventListener('click', () => {
    input.value = ''; categorySelect.value = ''; levelInputs.forEach(item => { item.checked = false; }); updateTopics(); render();
  });
  form.addEventListener('submit', event => { event.preventDefault(); render(); });
  input.addEventListener('input', render);
  document.addEventListener('click', event => {
    if (!form.contains(event.target)) { results.hidden = true; panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
  });
  void loadPages.then(render);
})();
