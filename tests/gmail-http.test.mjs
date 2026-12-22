import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {generateKeyPairSync, randomBytes, sign} from 'node:crypto';
import {once} from 'node:events';
import {cp, mkdir, mkdtemp, readdir, rm, writeFile} from 'node:fs/promises';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const binary = process.env.PHP_BIN || 'php';
const php = /[\\/]/.test(binary) ? resolve(binary) : binary;
const probe = spawnSync(php, ['-r', 'exit(PHP_VERSION_ID>=80100 && extension_loaded("openssl") && extension_loaded("pdo_sqlite") && extension_loaded("mbstring") ? 0 : 77);']);
const skip = probe.error?.code === 'ENOENT' || probe.status === 77 ? 'PHP 8.1+, OpenSSL, SQLite et mbstring requis' : false;
const source = fileURLToPath(new URL('../', import.meta.url));
const host = 'www.videogamesbattle.com';
const client = '123456789-test.apps.googleusercontent.com';
const now = () => Math.floor(Date.now() / 1000);
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});

// Only the temporary fixture trusts this ephemeral signing key.
function credential(nonce, claims = {}) {
  const header = encode({alg: 'RS256', kid: 'test-key', typ: 'JWT'});
  const payload = encode({
    iss: 'https://accounts.google.com', aud: client, sub: '109999999999999999999',
    iat: now(), exp: now() + 3600, nonce, email: 'vgb.fixture@gmail.com', email_verified: true, ...claims,
  });
  const message = header + '.' + payload;
  return message + '.' + sign('RSA-SHA256', Buffer.from(message), privateKey).toString('base64url');
}

async function fixture(t, legacyToken, configuredClient = client) {
  const root = await mkdtemp(join(tmpdir(), 'vgb-gmail-http-'));
  const web = join(root, 'web');
  const storage = join(root, '.vgb-tournoi-private');
  let server;
  t.after(async () => {
    if (server?.pid && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close');
      server.kill();
      await closed;
    }
    await rm(root, {recursive: true, force: true});
  });
  await mkdir(web);
  await mkdir(storage);
  for (const file of await readdir(source)) {
    if (file.endsWith('.php') || ['public', 'data', 'third_party'].includes(file)) {
      await cp(join(source, file), join(web, file), {recursive: true});
    }
  }
  const password = randomBytes(18).toString('hex');
  await writeFile(join(storage, 'access.hash'), execFileSync(php, [
    '-r', 'echo password_hash($argv[1], PASSWORD_BCRYPT, ["cost"=>4]);', '--', password,
  ]));
  await writeFile(join(storage, 'google-certs.json'), JSON.stringify({
    expires: now() + 3600, certs: {'test-key': publicKey.export({type: 'spki', format: 'pem'})},
  }));
  if (legacyToken) {
    execFileSync(php, ['-r', `
      require 'tournament.php';
      $user=hash('sha256', $argv[2]);
      $duel=vgb_api($argv[1], 'GET /api/state', $user, [])['matches'][0];
      vgb_api($argv[1], 'POST /api/vote', $user, ['matchId'=>$duel['id'], 'gameId'=>$duel['gameA']]);
    `, '--', join(storage, 'official.sqlite'), legacyToken], {cwd: web});
  }
  await writeFile(join(web, 'router.php'), "<?php $_SERVER['HTTPS']='on';require __DIR__.'/index.php';");
  server = spawn(php, ['-d', 'session.save_path=' + root, '-d', 'allow_url_fopen=0',
    '-d', 'disable_functions=curl_exec,curl_multi_exec', '-S', '127.0.0.1:0', 'router.php'], {
    cwd: web, env: {...process.env, VGB_GOOGLE_CLIENT_ID: configuredClient}, stdio: ['ignore', 'ignore', 'pipe'],
  });
  const port = await new Promise((resolvePort, reject) => {
    let log = '';
    server.once('error', reject);
    server.once('exit', () => reject(new Error(log)));
    server.stderr.on('data', chunk => {
      log += chunk;
      const match = log.match(/127\.0\.0\.1:(\d+)\) started/);
      if (match) resolvePort(Number(match[1]));
    });
  });
  return function browser(cookie = '', previous = '') {
    async function send(path, expected, body, headers = {}) {
      const form = path === '/_access';
      const response = await new Promise((resolveResponse, reject) => {
        const req = request({
          hostname: '127.0.0.1', port, path, method: body === undefined ? 'GET' : 'POST',
          headers: {Host: host, Origin: 'https://' + host, Cookie: [cookie, previous].filter(Boolean).join('; '),
            ...(path === '/api/vote' ? {'X-VGB-Edition': 'gmail-v1'} : {}),
            'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', ...headers},
        }, resolveResponse);
        req.on('error', reject);
        req.end(form ? new URLSearchParams(body).toString() : JSON.stringify(body));
      });
      for (const value of response.headers['set-cookie'] || []) {
        if (value.startsWith('VGBPrivate=')) cookie = value.split(';')[0];
        if (value.startsWith('__Host-VGBVoter=')) {
          assert.match(value, /Max-Age=0/i, 'Aucun nouveau cookie de vote');
          previous = '';
        }
      }
      const text = (await response.setEncoding('utf8').toArray()).join('');
      assert.equal(response.statusCode, expected, path + ' → ' + response.statusCode + ' ' + text.slice(0, 150));
      return response.headers['content-type']?.includes('application/json') ? JSON.parse(text) : text;
    }
    async function start() {
      await send('/_access', 303, {password, next: '/duel/P01-1'});
      const html = await send('/duel/P01-1', 200);
      assert.ok(html.includes(client));
      const nonce = html.match(/data-nonce="([a-f0-9]{64})"/)?.[1];
      assert.ok(nonce);
      return nonce;
    }
    async function login(claims) {
      const jwt = credential(await start(), claims);
      const before = cookie;
      const result = await send('/api/auth/google', 200, {credential: jwt});
      assert.equal(result.ok, true);
      assert.ok(cookie && cookie !== before, 'La session doit changer après la connexion.');
      await browser(before).send('/api/state', 401);
      return jwt;
    }
    return {send, start, login, access: () => send('/_access', 303, {password}), tab: () => browser(cookie, previous), hasLegacy: () => Boolean(previous)};
  };
}

test('Accès privé puis Gmail, vote unique sur deux navigateurs et déconnexion', {skip, timeout: 20000}, async t => {
  const browser = await fixture(t);
  const first = browser();
  await first.send('/api/state', 401);
  const jwt = await first.login();
  await first.send('/api/auth/google', 409, {credential: jwt});
  const state = await first.send('/api/state', 200);
  assert.equal(state.officialVotes, true);
  const duel = state.matches.find(m => m.status === 'open');
  const ballot = {matchId: duel.id, gameId: duel.gameA};
  await first.send('/api/vote', 409, ballot, {'X-VGB-Edition': 'official-v1'});
  await first.send('/api/vote', 403, ballot, {Origin: 'https://other.invalid'});
  await first.send('/api/vote', 200, ballot);
  const tab = first.tab();
  assert.deepEqual((await tab.send('/api/account/export', 200)).votes, {[duel.id]: duel.gameA});
  const second = browser();
  await second.start();
  await second.send('/api/auth/google', 401, {credential: jwt});
  await second.send('/api/state', 401);
  await second.login({email: 'vgbfixture@gmail.com'});
  const saved = await second.send('/api/state', 200);
  assert.deepEqual(saved.myVotes, {[duel.id]: duel.gameA});
  await second.send('/api/vote', 409, {...ballot, gameId: duel.gameB, userId: 'other'});
  assert.equal((await second.send('/api/state', 200)).stats.votes, 1);
  await first.send('/api/auth/logout', 200, {});
  await first.send('/api/state', 401);
  await tab.send('/api/account/export', 401);
  await tab.send('/api/vote', 401, ballot);
  const other = browser();
  await other.login({sub: '108888888888888888888', email: 'vgb.other@gmail.com'});
  assert.deepEqual((await other.send('/api/state', 200)).myVotes, {});
  await other.send('/api/vote', 200, {...ballot, gameId: duel.gameB});
  const updated = (await second.send('/api/state', 200)).matches.find(m => m.id === duel.id);
  assert.deepEqual([updated.votesA, updated.votesB], [1, 1]);
});

test('Un ancien bulletin exige un choix explicite avant rattachement au compte Gmail', {skip, timeout: 20000}, async t => {
  const token = randomBytes(32).toString('hex');
  const browser = await fixture(t, token);
  const first = browser('', '__Host-VGBVoter=' + token);
  const other = browser('', '__Host-VGBVoter=' + token);
  const jwt = credential(await first.start());
  const otherJwt = credential(await other.start(), {sub: '108888888888888888888', email: 'vgb.other@gmail.com'});
  const missing = await first.send('/api/auth/google', 400, {credential: jwt});
  assert.equal(missing.code, 'legacy_choice_required');
  await first.send('/api/state', 401);
  await first.send('/api/auth/google', 200, {credential: jwt, claim: true});
  assert.equal(first.hasLegacy(), false);
  const state = await first.send('/api/state', 200);
  const duel = state.matches[0];
  assert.deepEqual(state.myVotes, {[duel.id]: duel.gameA});
  assert.equal(state.stats.votes, 1);
  await first.send('/api/vote', 409, {matchId: duel.id, gameId: duel.gameB});
  const taken = await other.send('/api/auth/google', 409, {credential: otherJwt, claim: true});
  assert.equal(taken.code, 'legacy_changed');
  await other.send('/api/state', 401);
});

test('Le mot de passe seul et les jetons Google invalides ne donnent aucun accès aux votes', {skip, timeout: 20000}, async t => {
  const browser = await fixture(t);
  const visitor = browser();
  const nonce = await visitor.start();
  await visitor.send('/api/state', 401);
  await visitor.send('/api/account/export', 401);
  await visitor.send('/api/vote', 401, {matchId: 'P01-1', gameId: 'fake'});
  await visitor.send('/api/auth/google', 403, {credential: credential(nonce)}, {Origin: 'https://other.invalid'});
  await visitor.send('/api/auth/google', 401, {credential: credential(nonce, {azp: 'other.apps.googleusercontent.com'})});
  await visitor.send('/api/state', 401);
  for (const claims of [
    {email: 'vgb@gmail.com.invalid'}, {email_verified: false}, {iss: 'https://issuer.invalid'},
    {aud: 'other.apps.googleusercontent.com'}, {nonce: '0'.repeat(64)}, {sub: ''},
    {iat: now() - 7200, exp: now() - 3600}, {iat: now() + 3600, exp: now() + 7200}, null,
  ]) {
    const user = browser();
    const token = credential(await user.start(), claims || {});
    const jwt = claims ? token : token.replace(/[^.]+$/, randomBytes(256).toString('base64url'));
    const expected = claims?.email || claims?.email_verified === false ? 403 : 401;
    await user.send('/api/auth/google', expected, {credential: jwt});
    await user.send('/api/state', 401);
  }
});

test('Une configuration Google invalide ne réactive jamais le vote par cookie', {skip, timeout: 20000}, async t => {
  const browser = await fixture(t, null, 'invalid');
  const visitor = browser('', '__Host-VGBVoter=' + randomBytes(32).toString('hex'));
  await visitor.access();
  assert.equal((await visitor.send('/api/state', 503)).code, 'google_not_configured');
  await visitor.send('/api/vote', 503, {matchId: 'P01-1', gameId: 'fake'});
});
