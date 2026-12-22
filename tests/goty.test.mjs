import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTournament,RULES} from '../src/tournament.mjs';

const games=Array.from({length:256},(_,i)=>({id:'ranked-'+i,seed:i+1,title:'Fixture '+i,aliases:['Alias '+i],score:90}));
const options={games,community:true,now:()=>Date.UTC(2030,0,1),rules:{...RULES,nominationVotes:2,minVotes:1}};
const nomination=title=>({title,platform:'PC',year:2026});
const award=awardYear=>({...nomination('Award fixture '+awardYear),awardYear,source:'https://example.invalid/'+awardYear});
const temporaryDb=ctx=>{
  const dir=mkdtempSync(join(tmpdir(),'vgb-goty-'));
  ctx.after(()=>rmSync(dir,{recursive:true,force:true}));
  return join(dir,'test.sqlite');
};
function addUsers(t) {
  for(const id of ['a','b'])t.db.prepare('INSERT INTO users VALUES(?,?,0)').run(id,id+'@example.invalid');
}
function candidates(t,count) {
  for(let i=0;i<count;i++)t.nominate('a',nomination('Nominee '+i));
  return t.nominationState().candidates.map(g=>g.id);
}

test('trois soutiens par compte, trois élus irrévocables, puis attente des trois GOTY',ctx=>{
  const t=createTournament(options);
  ctx.after(()=>t.close());
  addUsers(t);
  const initial=t.nominationState();
  assert.equal(initial.slots,3);
  assert.deepEqual(initial.goty,[2027,2028,2029].map((awardYear,i)=>({awardYear,seed:254+i,gameId:null})));
  assert.equal(t.games.length,250);
  assert.equal(t.state().stats.open,854);
  const ids=candidates(t,4);
  for(const id of ids.slice(0,3)) t.supportNomination('a',id,true);
  t.supportNomination('a',ids[0],true);
  assert.throws(()=>t.supportNomination('a',ids[3],true),{code:'nomination_limit'});
  t.supportNomination('a',ids[2],false);
  t.supportNomination('a',ids[3],true);
  const selected=[ids[3],ids[0],ids[1]];
  t.supportNomination('b',selected[0],true);
  assert.throws(()=>t.supportNomination('a',selected[0],false),{code:'nomination_selected'});
  for(const id of selected.slice(1)) t.supportNomination('b',id,true);
  assert.deepEqual(t.nominationState().selected,selected);
  assert.deepEqual(t.games.slice(250).map(g=>g.seed),[251,252,253]);
  assert.throws(()=>t.nominate('a',nomination('New title')),{code:'nominations_closed'});
  assert.throws(()=>t.supportNomination('b',ids[2],true),{code:'nominations_closed'});
  assert.throws(()=>t.assignGoty({...award(2027),title:'Nominee 3'}),{code:'duplicate_goty'});
  t.db.exec("UPDATE matches SET votes_a=1 WHERE status='open'");
  assert.equal(t.tick(),0);
  assert.equal(t.state().stats.open,875);
  assert.equal(t.getMeta('phase'),'community');
  for(const year of [2027,2028,2029]) t.assignGoty(award(year));
  assert.equal(t.state().stats.open,896);
  assert.equal(t.getMeta('phase'),'pools');
  assert.equal(t.tick(),0);
  t.db.exec("UPDATE matches SET votes_a=1 WHERE votes_a=0");
  assert.equal(t.tick(),896);
  assert.equal(t.getMeta('phase'),'bracket');
  assert.equal(t.state().qualified.length,128);
});

test('attribution dans le désordre, redémarrage, tirage et votes stables',ctx=>{
  const path=temporaryDb(ctx);
  let now=Date.UTC(2030,0,1);
  const args={...options,path,now:()=>now};
  let t=createTournament(args);
  ctx.after(()=>t.close());
  addUsers(t);
  const winner=t.assignGoty(award(2029));
  assert.equal(winner.seed,256);
  assert.equal(t.groups[0].at(-1).id,winner.id);
  assert.equal(t.groups[1].at(-1),null);
  assert.equal(t.state().stats.open,861);
  const first=t.matches().find(m=>m.gameB===winner.id);
  t.vote('a',first.id,winner.id);
  now+=20000;
  t.close();
  t=createTournament(args);
  assert.deepEqual(t.nominationState().goty[2],{awardYear:2029,seed:256,gameId:winner.id});
  for(const year of [2027,2028]) t.assignGoty(award(year));
  assert.equal(t.getMeta('phase'),'community');
  assert.equal(t.state().stats.open,875);
  const ids=candidates(t,3);
  for(const id of ids) for(const voter of ['a','b']) t.supportNomination(voter,id,true);
  assert.equal(t.getMeta('phase'),'pools');
  assert.equal(t.games.length,256);
  assert.deepEqual(t.games.slice(250).map(g=>g.seed),[251,252,253,254,255,256]);
  assert.deepEqual(t.games.slice(253).map(g=>g.source),[2027,2028,2029].map(year=>award(year).source));
  assert.equal(new Set(t.groups.flat().map(game=>game.id)).size,256);
  const matches=t.matches();
  for(const game of t.games.slice(250)){
    const duels=matches.filter(m=>[m.gameA,m.gameB].includes(game.id));
    assert.equal(duels.length,7);
    assert.ok(duels.every(m=>m.groupId===257-game.seed&&m.status==='open'));
  }
  assert.equal(t.match(first.id).openedAt,first.openedAt);
  assert.equal(t.state('a').myVotes[first.id],winner.id);
  assert.throws(()=>t.assignGoty(award(2029)),{code:'goty_closed'});
});

test('un GOTY ne peut être anticipé, dupliqué, inventé sans source HTTPS ou remplacé',ctx=>{
  let now=Date.UTC(2026,11,22);
  const t=createTournament({...options,now:()=>now});
  ctx.after(()=>t.close());
  addUsers(t);
  assert.throws(()=>t.assignGoty(award(2027)),{code:'goty_future'});
  now=Date.UTC(2028,11,31);
  for(const bad of [{awardYear:2026},{awardYear:2030},{awardYear:[2027]},{year:2028},{year:1949},
    {title:'  '},{platform:''},{source:'http://example.invalid/'},{source:'https://x:y@example.invalid/'},
    {source:''},{source:'https://'}, {source:'javascript:void(0)'}]){
    assert.throws(()=>t.assignGoty({...award(2027),...bad}),{code:'invalid_goty'});
  }
  for(const title of ['Fixture 1 (2001)','Alias 1']){
    assert.throws(()=>t.assignGoty({...award(2027),title}),{code:'duplicate_goty'});
  }
  assert.equal(t.games.length,250);
  const game=t.assignGoty({...award(2027),awardYear:'2027',year:'2026'});
  assert.equal(game.awardYear,2027);
  assert.throws(()=>t.assignGoty({...award(2027),title:'Other'}),{code:'goty_assigned'});
  assert.throws(()=>t.assignGoty({...award(2028),title:game.title}),{code:'duplicate_goty'});
  assert.throws(()=>t.nominate('a',nomination(game.title)),{code:'duplicate_nomination'});
  assert.equal(t.games.length,251);
});

test('un candidat non élu qui devient GOTY libère les soutiens sans consommer de place communautaire',ctx=>{
  const t=createTournament(options);
  ctx.after(()=>t.close());
  addUsers(t);
  const ids=candidates(t,4);
  for(const id of ids.slice(0,3))t.supportNomination('a',id,true);
  t.assignGoty({...award(2027),title:'Nominee 0'});
  assert.equal(t.nominationState('a').candidates.length,3);
  assert.deepEqual(t.nominationState().selected,[]);
  assert.throws(()=>t.supportNomination('b',ids[0],true),{code:'nomination_missing'});
  t.supportNomination('a',ids[3],true);
  assert.equal(t.nominationState('a').candidates.filter(g=>g.supported).length,3);
});

for(const mode of ['quatre soutiens','quatre qualifiés','ancienne édition classique']){
  test('refus sans perte de données au redémarrage avec '+mode,ctx=>{
    const path=temporaryDb(ctx);
    const t=createTournament({...options,path,community:mode!=='ancienne édition classique'});
    addUsers(t);
    if(mode==='ancienne édition classique') t.start();
    else {
      const ids=candidates(t,4);
      if(mode==='quatre soutiens') {
        for(const id of ids) t.db.prepare('INSERT INTO nomination_votes VALUES(?,?)').run('a',id);
      } else {
        t.setMeta('wildcards',JSON.stringify(ids.map((id,i)=>({id,seed:251+i}))));
      }
    }
    const match=t.matches().find(m=>m.groupId===7);
    t.vote('a',match.id,match.gameA);
    const snapshot=db=>['votes','matches','meta','nominations','nomination_votes','audit'].map(
      table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());
    const before=snapshot(t.db);
    t.close();
    assert.throws(()=>createTournament({...options,path}),/DATA_DIR/);
    const db=new DatabaseSync(path,{readOnly:true});
    try { assert.deepEqual(snapshot(db),before); } finally { db.close(); }
  });
}
