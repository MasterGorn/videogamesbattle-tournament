import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile, spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const php = process.env.PHP_BIN || 'php';
const probe = spawnSync(php, ['-r', 'exit(PHP_VERSION_ID>=80100 && extension_loaded("pdo_sqlite") ? 0 : 77);']);
const skip = probe.error?.code === 'ENOENT' || probe.status === 77 ? 'PHP 8.1+ avec pdo_sqlite requis' : false;
const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const old = '1'.repeat(64), alice = 'g_' + 'a'.repeat(64), bob = 'g_' + 'b'.repeat(64);
const bridge = `
require $argv[1].'tournament.php';
require $argv[1].'legacy.php';
try {
    $result = match ($argv[3]) {
        'init' => vgb_api($argv[2], 'GET /api/state', $argv[4], [])['ok'],
        'summary' => vgb_legacy_summary($argv[2], $argv[4]),
        'claim' => vgb_claim_legacy($argv[2], $argv[4], $argv[5]),
    };
    echo json_encode($result, JSON_THROW_ON_ERROR);
} catch (RuntimeException $error) {
    echo json_encode([$error->getCode(), $error->getMessage()], JSON_THROW_ON_ERROR);
}`;

async function fixture(t, initialize = true) {
  const dir = await mkdtemp(join(tmpdir(), 'vgb-legacy-'));
  const path = join(dir, 'official.sqlite');
  let db;
  t.after(async () => {
    db?.close();
    await rm(dir, {recursive: true, force: true});
  });
  async function call(...args) {
    const {stdout} = await run(php, ['-r', bridge, '--', root, path, ...args], {timeout: 15000});
    return JSON.parse(stdout);
  }
  const summary = (source = old) => call('summary', source);
  const claim = (target = alice, source = old) => call('claim', source, target);
  if (!initialize) return {path, summary, claim};
  assert.equal(await call('init', alice), true);
  db = new DatabaseSync(path);
  const user = id => db.prepare('INSERT INTO users VALUES (?,?,?)').run(id, id + '@voter.invalid', 1);
  const vote = (id, match) => {
    db.prepare('INSERT INTO votes SELECT ?,id,game_a,123 FROM matches WHERE id=?').run(id, match);
    db.prepare('UPDATE matches SET votes_a=votes_a+1 WHERE id=?').run(match);
  };
  const nominate = (id, name) => db.prepare("INSERT INTO nominations VALUES (?,?,?,'PC',2000,?)")
    .run(name, name, name, id);
  const support = (id, name) => db.prepare('INSERT INTO nomination_votes VALUES (?,?)').run(id, name);
  const rows = table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all();
  const snapshot = () => ['users', 'votes', 'nominations', 'nomination_votes', 'matches'].map(rows);
  user(old);
  vote(old, 'P01-1');
  nominate(old, 'one');
  support(old, 'one');
  return {db, summary, claim, user, vote, nominate, support, rows, snapshot};
}

test('Aucune base créée par un ancien cookie et aucune reprise sans bulletin, proposition ou soutien', {skip}, async t => {
  const absent = await fixture(t, false);
  assert.equal(await absent.summary(), null);
  assert.equal(await absent.claim(), false);
  assert.equal(existsSync(absent.path), false);
  const {summary, claim, user} = await fixture(t);
  const empty = '2'.repeat(64);
  assert.equal(await summary(empty), null);
  user(empty);
  assert.equal(await summary(empty), null);
  assert.equal(await claim(alice, empty), false);
});

test('Deux rattachements simultanés ne peuvent transférer les mêmes données qu’une fois', {skip}, async t => {
  const {summary, claim, rows, db} = await fixture(t);
  assert.deepEqual(await summary(), {votes: 1, nominations: 1, supports: 1});
  const matches = rows('matches');
  const results = await Promise.all([claim(alice), claim(bob)]);
  assert.deepEqual([...results].sort(), [false, true]);
  const winner = results[0] ? alice : bob;
  for (const table of ['votes', 'nominations', 'nomination_votes']) {
    assert.deepEqual(rows(table).map(row => row.user_id), [winner]);
  }
  assert.equal(rows('votes')[0].created_at, 123);
  assert.deepEqual(rows('users').map(row => row.id), [winner]);
  assert.equal(await summary(), null);
  assert.equal(await claim(), false);
  assert.deepEqual(await claim(bob, winner), [503, 'legacy_unavailable']);
  assert.deepEqual(rows('matches'), matches);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});

test('Fusion avec un compte existant sans doublon et avec exactement trois soutiens', {skip}, async t => {
  const {user, vote, nominate, support, claim, rows} = await fixture(t);
  user(alice);
  vote(alice, 'P01-2');
  for (const name of ['two', 'three']) {
    nominate(alice, name);
    support(alice, name);
  }
  const matches = rows('matches');
  assert.equal(await claim(), true);
  assert.deepEqual(rows('votes').map(row => row.user_id), [alice, alice]);
  assert.deepEqual(rows('nomination_votes').map(row => row.user_id), [alice, alice, alice]);
  assert.deepEqual(rows('matches'), matches);
});

for (const reason of ['duel', 'soutien', 'quota']) {
  test('Conflit de ' + reason + ' sans aucune modification en base', {skip}, async t => {
    const {user, vote, nominate, support, claim, snapshot} = await fixture(t);
    user(alice);
    if (reason === 'duel') vote(alice, 'P01-1');
    if (reason === 'soutien') support(alice, 'one');
    if (reason === 'quota') {
      for (const name of ['two', 'three', 'four']) {
        nominate(alice, name);
        support(alice, name);
      }
    }
    const before = snapshot();
    assert.deepEqual(await claim(), [409, 'legacy_conflict']);
    assert.deepEqual(snapshot(), before);
  });
}

test('Identifiants incorrects ou erreur SQLite en cours de transfert, aucune écriture partielle', {skip}, async t => {
  const {db, summary, claim, snapshot} = await fixture(t);
  const before = snapshot();
  const error = [503, 'legacy_unavailable'];
  assert.deepEqual(await claim(old), error);
  assert.deepEqual(await summary(alice), error);
  assert.deepEqual(await claim(alice, old + '\n'), error);
  db.exec("CREATE TRIGGER blocked BEFORE UPDATE ON nominations BEGIN SELECT RAISE(ROLLBACK, 'stop'); END");
  assert.deepEqual(await claim(), error);
  assert.deepEqual(snapshot(), before);
});
