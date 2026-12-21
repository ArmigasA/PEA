// Isolated interface scenarios. This module never writes to Auth or Firestore.
const workspace = document.getElementById('system-workspace');
const make = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
if (workspace && !document.getElementById('system-test')) {
  const panel = make('section', '', 'system-panel test-lab');
  panel.id = 'system-test'; panel.hidden = true;
  const heading = make('h2', 'Laboratorio de pruebas');
  const intro = make('p', 'Explora escenarios de perfil sin cambiar cuentas, permisos ni datos reales.');
  const controls = make('div', '', 'test-controls');
  const roleLabel = make('label', 'Rango simulado');
  const role = make('select');
  for (const [value, label] of [['Usuario','Usuario'],['Estudiante','Estudiante · Niño'],['Profesor','Profesor'],['Adulto','Adulto'],['Equipo de Desarrollo','Desarrollador']]) {
    const option = make('option', label); option.value = value; role.append(option);
  }
  roleLabel.append(role); controls.append(roleLabel);
  function toggle(label) {
    const wrap = make('label', '', 'test-toggle'), input = make('input');
    input.type = 'checkbox'; wrap.append(input, document.createTextNode(label)); controls.append(wrap); return input;
  }
  const beta = toggle('Funciones experimentales'), linked = toggle('Vínculo parental simulado');
  const nav = make('div', '', 'test-nav'), preview = make('div', '', 'test-preview');
  preview.setAttribute('aria-live','polite');
  let view = 'Perfil';
  const views = ['Perfil','Funciones+','Configuración','Inventario','Control parental','Racha','Notificaciones','Recursos'];
  const buttons = views.map(name => {
    const b = make('button', name.toUpperCase()); b.type = 'button';
    b.addEventListener('click', () => { view = name; render(); }); nav.append(b); return b;
  });
  function render() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(views[i] === view)));
    preview.replaceChildren(make('h3', view + ' · Vista simulada'));
    const adult = ['Adulto','Equipo de Desarrollo'].includes(role.value);
    const student = role.value === 'Estudiante';
    const lines = {
      'Perfil': ['Nombre visible, biografía, rango e insignias del perfil.', 'Los cambios de perfil están deshabilitados en esta vista.'],
      'Funciones+': ['Efectos, accesibilidad, idioma y funciones experimentales.', adult || student ? 'Control parental disponible para este rango.' : 'Control parental no disponible para este rango.'],
      'Configuración': ['Tema, tipografía, notificaciones y preferencias.', 'Los datos de cuenta son solo una representación.'],
      'Control parental': !adult && !student ? ['No disponible para este rango.'] : [
        adult ? 'Vista de administración de estudiantes vinculados.' : 'Vista de invitación a una persona adulta responsable.',
        linked.checked ? 'Escenario con vínculo activo.' : 'Escenario sin vínculo activo.',
        'En el sitio real se requiere verificar el correo y la vinculación.'
      ],
      'Racha': [beta.checked ? 'Disponible · consulta el calendario y las actividades.' : 'Bloqueada · requiere activar las funciones experimentales.'],
      'Inventario': ['Logros y títulos disponibles en el catálogo.', 'Las insignias de administración requieren asignación autorizada.'],
      'Notificaciones': ['Avisos del portal y estado de lectura.', 'En esta vista no se marcan avisos reales como leídos.'],
      'Recursos': ['Historia, Lengua, Matemáticas, Tecnología y Naturales.', role.value==='Profesor' ? 'Escenario de profesor: consulta de recursos y actividades.' : 'Consulta de recursos educativos.']
    };
    for (const line of lines[view]) preview.append(make('p', line));
    const examples = {
      'Perfil':['Nombre visible','Biografía','Rango','Insignias','Compartir perfil'],
      'Funciones+':['Efectos','Accesibilidad','Idioma','Funciones experimentales'],
      'Configuración':['Tema','Tipografía','Notificaciones','Verificación de enlaces'],
      'Inventario':['Logros','Títulos'],
      'Control parental':adult ? ['Invitación recibida','Estudiantes vinculados'] : student ? ['Invitar a un adulto','Estado del vínculo'] : [],
      'Racha':beta.checked ? ['Calendario','Lectura del día','Actividades'] : [],
      'Notificaciones':['Marcar como leídas'],
      'Recursos':['Abrir artículo','Consultar actividades']
    };
    const sample = make('div','','test-sample'), detail = make('p','','test-detail');
    for (const label of examples[view]) {
      const item = make('button',label); item.type='button';
      item.addEventListener('click', () => {
        detail.textContent = label + ' · Vista previa para ' + role.options[role.selectedIndex].textContent +
          '. Esta acción está disponible como referencia y no modifica datos reales.';
      });
      sample.append(item);
    }
    if (sample.childElementCount) preview.append(sample,detail);
    preview.append(make('small', 'Solo lectura · Ninguna acción se envía al servidor.'));
  }
  for (const control of [role,beta,linked]) control.addEventListener('change', render);
  panel.append(heading,intro,controls,nav,preview); workspace.append(panel); render();
}
