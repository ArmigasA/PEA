import test from 'node:test';
import assert from 'node:assert/strict';
import {seedKnowledge,rankEntries,sourceFor} from '../ormiga-data.js';

test('encuentra respuestas habituales y distingue cambio de recuperación',()=>{
  const cases=[
    ['¿Qué es el PEA?','seed-portal'],
    ['¿Cómo edito mi perfil?','seed-profile'],
    ['¿Cómo cambio la contraseña?','seed-password'],
    ['Olvidé mi contraseña','seed-recovery'],
    ['¿Dónde veo mis logros?','seed-inventory']
  ];
  for(const [question,id] of cases)assert.equal(rankEntries(question,seedKnowledge)[0]?.entry.id,id);
});
test('normaliza acentos y rechaza preguntas sin coincidencias',()=>{
  assert.equal(rankEntries('Que es el pea',seedKnowledge)[0]?.entry.id,'seed-portal');
  assert.equal(rankEntries('Zxqvplmnn',seedKnowledge).length,0);
});
test('solo admite rutas conocidas o páginas personalizadas registradas',()=>{
  const pages=new Map([['custom-historia','Historia nueva']]);
  assert.equal(sourceFor('custom-historia',pages).path,'pagina/?id=custom-historia');
  assert.equal(sourceFor('https://example.com',pages),null);
  assert.equal(sourceFor('custom-inexistente',pages),null);
});

test('cada respuesta inicial tiene una pregunta única y fuentes válidas',()=>{
  assert.equal(new Set(seedKnowledge.map(x=>x.id)).size,seedKnowledge.length);
  for(const item of seedKnowledge){
    assert.ok(item.question.length<=180&&item.answer.length<=3000);
    assert.ok(item.keywords.length<=16);
    assert.ok(item.sources.length>=1&&item.sources.length<=5);
    for(const id of item.sources)assert.ok(sourceFor(id),item.id+' · '+id);
    assert.equal(rankEntries(item.question,seedKnowledge)[0]?.entry.id,item.id);
  }
});

test('reconoce consultas educativas y administrativas frecuentes',()=>{
  const cases=[
    ['¿Dónde consulto las políticas de privacidad?','seed-privacy'],
    ['¿Cómo cambio el idioma del sitio?','seed-language-ui'],
    ['¿Cómo descargo mis datos de cuenta?','seed-account-data'],
    ['¿Qué ocurrió en la revolución de Corvexia?','seed-corvexia'],
    ['¿Quién fue Heise I?','seed-heise'],
    ['¿Qué es un imperio?','seed-empire']
  ];
  for(const [question,id] of cases)assert.equal(rankEntries(question,seedKnowledge)[0]?.entry.id,id);
});
