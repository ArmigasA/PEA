import test from 'node:test';
import assert from 'node:assert/strict';
import {articles,studyReferences,studyDay,previousDay,completeDays,streakCount} from '../study-data.js';

test('la fecha cambia a medianoche de Argentina',()=>{
  assert.equal(studyDay(new Date('2026-12-01T02:59:59Z')),20261130);
  assert.equal(studyDay(new Date('2026-12-01T03:00:00Z')),20261201);
});
test('el día anterior cruza meses, años y años bisiestos',()=>{
  assert.equal(previousDay(20260101),20251231);
  assert.equal(previousDay(20260301),20260228);
  assert.equal(previousDay(20240301),20240229);
});
test('solo cuentan lecturas con dos actividades distintas por artículo y día',()=>{
  const days=completeDays([
    {dayKey:20261127,read:true,completed:['q1','q1']},
    {dayKey:20261128,read:false,completed:['q1','q2']},
    {dayKey:20261129,read:true,completed:['q1','q2']},
    {dayKey:20261129,read:true,completed:['q2','q3']},
    {dayKey:20261130,read:true,completed:['q1','q3']}
  ]);
  assert.equal(days.size,2);
  assert.equal(streakCount(days,20261130),2);
  assert.equal(streakCount(days,20261201),2);
  assert.equal(streakCount(days,20261202),0);
});
test('el catálogo tiene referencias y preguntas válidas',()=>{
  assert.equal(new Set(articles.map(x=>x.id)).size,articles.length);
  for(const article of articles){
    assert.ok(studyReferences[article.id]);
    assert.ok(article.paragraphs.length>=2);
    assert.ok(article.questions.length>=2&&article.questions.length<=3);
    for(const [question,options,correct] of article.questions){
      assert.ok(question&&options.length>=2);
      assert.ok(Number.isInteger(correct)&&correct>=0&&correct<options.length);
    }
  }
});
