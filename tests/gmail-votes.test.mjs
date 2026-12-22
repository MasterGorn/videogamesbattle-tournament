import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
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
const engine = fileURLToPath(new URL('../tournament.php', import.meta.url));
const digest = value => createHash('sha256').update(value).digest('hex');
const alice = 'g_' + digest('google-sub-a');
const bob = 'g_' + digest('google-sub-b');

// Each request gets a fresh PHP process. Only the server-side account ID and SQLite file persist.
const bridge = `
require $argv[1];
try {
    $result = vgb_api($argv[2], $argv[3], $argv[4], json_decode($argv[5], true, 512, JSON_THROW_ON_ERROR));
    echo json_encode([200, $result], JSON_THROW_ON_ERROR);
} catch (RuntimeException $error) {
    echo json_encode([$error->getCode(), $error->getMessage()], JSON_THROW_ON_ERROR);
}`;

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'vgb-gmail-'));
  const path = join(dir, 'official.sqlite');
  t.after(() => rm(dir, {recursive: true, force: true}));
  async function api(route, account, body = {}) {
    const {stdout} = await run(php, ['-r', bridge, '--', engine, path, route, account, JSON.stringify(body)],
      {timeout: 15000, maxBuffer: 4 * 1024 * 1024});
    return JSON.parse(stdout);
  }
  async function state(account) {
    const [status, data] = await api('GET /api/state', account);
    assert.equal(status, 200);
    return data;
  }
  const vote = (account, match, gameId) => api('POST /api/vote', account, {matchId: match.id, gameId});
  const duels = (await state(alice)).matches.filter(m => m.status === 'open');
  return {path, api, state, vote, duels};
}

test('Un seul bulletin par compte et duel, même avec huit requêtes PHP concurrentes', {skip}, async t => {
  const {path, api, state, vote, duels: [first, second]} = await fixture(t);
  const choices = Array.from({length: 8}, (_, i) => i % 2 ? first.gameA : first.gameB);
  const results = await Promise.all(choices.map(id => vote(alice, first, id)));
  const statuses = results.map(([status]) => status);
  assert.deepEqual([...statuses].sort(), [200, 409, 409, 409, 409, 409, 409, 409]);
  const chosen = choices[statuses.indexOf(200)];
  const opposite = chosen === first.gameA ? first.gameB : first.gameA;
  assert.deepEqual((await state(alice)).myVotes, {[first.id]: chosen});
  assert.equal((await vote(alice, first, opposite))[0], 409);
  assert.equal((await vote(alice, second, second.gameA))[0], 200);
  assert.deepEqual((await state(bob)).myVotes, {});
  assert.equal((await vote(bob, first, opposite))[0], 200);

  const saved = await state(alice);
  assert.deepEqual(saved.myVotes, {[first.id]: chosen, [second.id]: second.gameA});
  assert.deepEqual((await api('GET /api/account/export', bob))[1].votes, {[first.id]: opposite});
  assert.equal(saved.stats.votes, 3);
  assert.equal(saved.stats.voters, 2);
  const db = new DatabaseSync(path);
  try {
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM votes').get().n, 3);
    const counts = db.prepare('SELECT votes_a, votes_b FROM matches WHERE id=?');
    assert.deepEqual([first, second].map(({id}) => {
      const row = counts.get(id);
      return [row.votes_a, row.votes_b];
    }), [[1, 1], [1, 0]]);
    assert.throws(() => db.prepare('INSERT INTO votes VALUES (?,?,?,?)').run(alice, first.id, opposite, 0),
      /UNIQUE constraint failed/);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { db.close(); }
});

test('Un nouveau compte ne récupère ni ne supprime le vote antérieur d’un autre participant', {skip}, async t => {
  const {path, state, vote, duels: [duel]} = await fixture(t);
  const legacy = digest('previous-browser-token');
  const db = new DatabaseSync(path);
  try {
    db.prepare('INSERT INTO users VALUES (?,?,?)').run(legacy, legacy + '@voter.invalid', 1);
    db.prepare('INSERT INTO votes VALUES (?,?,?,?)').run(legacy, duel.id, duel.gameB, 1);
    db.prepare('UPDATE matches SET votes_b=1 WHERE id=?').run(duel.id);
    assert.deepEqual((await state(alice)).myVotes, {});
    assert.equal((await vote(alice, duel, duel.gameA))[0], 200);
    const result = await state(alice);
    const match = result.matches.find(m => m.id === duel.id);
    assert.deepEqual([match.votesA, match.votesB, result.stats.votes, result.stats.voters], [1, 1, 2, 2]);
    assert.equal(db.prepare('SELECT game_id FROM votes WHERE user_id=? AND match_id=?').get(legacy, duel.id).game_id, duel.gameB);
  } finally { db.close(); }
});
