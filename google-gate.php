<?php
declare(strict_types=1);

function vgb_google_gate(string $client, string $nonce, ?array $legacy): never
{
    $scriptNonce = base64_encode(random_bytes(24));
    header('Content-Type: text/html; charset=utf-8');
    header('Cross-Origin-Opener-Policy: same-origin-allow-popups');
    header("Content-Security-Policy: default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: https://*.googleusercontent.com; script-src 'nonce-$scriptNonce' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/");
    $logo = base64_encode(file_get_contents(__DIR__ . '/public/assets/vgb-logo-horizontal-sombre.svg'));
    ?>
<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connexion · Video Games Battle</title>
<style>
*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse at 50% 24%,#2b3741,transparent 58%),#171c21;color:#fff;font:16px/1.5 system-ui,sans-serif}
main{width:min(92vw,450px);margin:2rem auto}main>img{display:block;width:60%;margin:0 auto 2rem}section{padding:clamp(18px,5vw,36px);background:#20272e;border:1px solid #414c56;border-radius:20px;box-shadow:0 24px 70px #06090f45}
h1{font-size:clamp(25px,6vw,32px);line-height:1.15;letter-spacing:-.04em;margin:.45rem 0 1rem}
b{color:#ff895e;letter-spacing:.13em;font-size:12px}p,small,fieldset{color:#d6dfe7}small{display:block;margin-top:1.25rem;font-size:13px}fieldset{margin:1rem 0;border:1px solid #586674;border-radius:10px;font-size:14px;padding:.7rem;min-inline-size:0}legend{font-weight:bold;color:white}label{display:flex;align-items:flex-start;gap:.45rem;margin-top:.7rem;cursor:pointer}input{accent-color:#ff733d}
#google-button{min-height:42px}#message{font-size:14px;color:#ffb297}#message:empty,[hidden]{display:none}a{color:#ff986a}a:focus-visible,input:focus-visible{outline:2px solid #ff7b37;outline-offset:3px}
</style></head>
<body><main><img alt="Video Games Battle" src="data:image/svg+xml;base64,<?=$logo?>">
<section><b>VOTES OFFICIELS</b>
<h1>Rejoins l’arène</h1>
<p>Connecte-toi avec ton adresse <strong>@gmail.com</strong> pour retrouver tes choix sur tous tes appareils. Tu as une voix par duel. Chaque vote est définitif.</p>
<?php if ($legacy): ?>
<fieldset id="legacy"><legend>Choix enregistrés sur ce navigateur</legend>
<?php
$counts = [];
foreach (['votes'=>'vote', 'nominations'=>'proposition', 'supports'=>'soutien'] as $key=>$name) {
    $count = $legacy[$key];
    if ($count) $counts[] = $count . ' ' . $name . ($count > 1 ? 's' : '');
}
echo implode(' · ', $counts);
?>
<label><input name="claim" type="radio" value="yes">Ce sont mes choix. Les associer définitivement à mon compte Gmail.</label>
<label><input name="claim" type="radio" value="no">Laisser ces choix à un autre joueur de cet appareil.</label>
</fieldset>
<?php endif; ?>
<div id="google-button" data-client="<?=htmlspecialchars($client, ENT_QUOTES, 'UTF-8')?>" data-nonce="<?=$nonce?>"></div>
<p id="message" role="status">Chargement de Google…</p>
<a href="" id="retry" hidden>Réessayer</a>
<small>Le tournoi conserve un identifiant de compte pour compter tes votes. Ton adresse Gmail reste privée et le site n’a pas accès à tes messages.</small>
<noscript>Active JavaScript pour te connecter.</noscript>
</section></main>
<script nonce="<?=$scriptNonce?>">
const slot = document.getElementById('google-button');
const message = document.getElementById('message');
const retry = document.getElementById('retry');
const legacy = document.getElementById('legacy');
let busy = false;
function fail(text) {
  message.textContent = text;
  retry.hidden = false;
}
async function signIn(response) {
  if (busy) return;
  busy = true;
  const claim = document.querySelector('input[name=claim]:checked')?.value === 'yes';
  if (legacy) legacy.disabled = true;
  message.textContent = 'Vérification du compte…';
  try {
    const result = await fetch('/api/auth/google', {
      method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({credential:response.credential, claim})
    });
    const data = await result.json();
    if (result.ok && data.ok) return location.reload();
    const errors = {
      gmail_required:'Choisis un compte avec une adresse vérifiée qui se termine par @gmail.com.',
      access_required:'Ton accès privé a expiré. Reconnecte-toi.',
      login_expired:'Ta demande de connexion a expiré. Recharge cette page.',
      legacy_conflict:'Des choix sont déjà enregistrés sur ce compte pour les mêmes duels ou soutiens. Aucun choix n’a été déplacé. Contacte l’équipe du tournoi.',
      legacy_changed:'Ces choix ont déjà été rattachés. Recharge la page pour continuer.'
    };
    fail(errors[data.code] || 'La connexion a échoué. Réessaie dans un instant.');
  } catch {
    fail('Impossible de joindre le tournoi. Vérifie ta connexion.');
  } finally {
    busy = false;
    if (legacy) legacy.disabled = false;
  }
}
function initGoogle() {
  clearTimeout(timer);
  retry.hidden = true;
  google.accounts.id.initialize({client_id:slot.dataset.client, nonce:slot.dataset.nonce, callback:signIn, auto_select:false});
  function display() {
    message.textContent = '';
    google.accounts.id.renderButton(slot, {theme:'outline',size:'large',text:'signin_with',locale:'fr',width:Math.min(360,slot.clientWidth)});
  }
  if (legacy && !document.querySelector('input[name=claim]:checked')) {
    message.textContent = 'Précise à qui appartiennent ces choix pour continuer.';
    legacy.addEventListener('change', display, {once:true});
  } else display();
}
const script = document.createElement('script');
const unavailable = () => fail('Google est indisponible. Vérifie que le navigateur autorise le bouton de connexion Google.');
const timer = setTimeout(unavailable, 12000);
script.onload = () => { try { initGoogle(); } catch { unavailable(); } };
script.onerror = unavailable;
script.src = 'https://accounts.google.com/gsi/client';
document.head.append(script);
</script></body></html>
<?php
    exit;
}
