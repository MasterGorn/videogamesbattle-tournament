<?php
declare(strict_types=1);
// OVH official edition behind the private gate. No file in this checkout is served directly.
ini_set('display_errors', '0');
umask(0077);
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'");

const VGB_INIT_FINGERPRINT = 'b3ed49f400cdb90c06facfaddf80312bf5ee974366302e0b7efd2db93d00bad9';
const VGB_TTL = 43200;
const VGB_PAGE = '~^/(?:|poules|tableau|jeux|propositions|profil|regles|duel/[a-zA-Z0-9_-]+)/?$~D';
const VGB_MIME = [
    'js'=>'text/javascript; charset=utf-8','css'=>'text/css; charset=utf-8','webmanifest'=>'application/manifest+json',
    'png'=>'image/png','svg'=>'image/svg+xml','webp'=>'image/webp','jpg'=>'image/jpeg',
    'ttf'=>'font/ttf','woff2'=>'font/woff2'
];

function reply(int $status, array $data): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function deny(int $status=401, string $code='access_required'): never {
    reply($status, ['code'=>$code, 'error'=>'Accès privé.']);
}
function gate(string $target,string $error='',int $status=401): never {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    $logo=base64_encode(file_get_contents(__DIR__.'/public/assets/vgb-logo-horizontal-sombre.svg'));
    $target=htmlspecialchars($target,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    $hint=$error===''?'':'<p role="alert">'.htmlspecialchars($error,ENT_QUOTES,'UTF-8').'</p>';
    echo <<<HTML
<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accès privé · Video Games Battle</title><meta name="robots" content="noindex,nofollow,noarchive">
<style>
*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse at 50% 24%,#2b3741,transparent 58%),#171c21;color:#ffffff;font:16px/1.5 system-ui,sans-serif}
main{width:min(90vw,410px);margin:3rem auto}img{display:block;width:67%;margin:0 auto 2.4rem}
form{padding:clamp(22px,6vw,36px);background:#20272e;border:1px solid #414c56;border-radius:20px;box-shadow:0 24px 70px #06090f45}
h1{font-size:clamp(26px,7vw,32px);line-height:1.15;letter-spacing:-.04em;margin:0 0 1.65rem;display:flex;align-items:center;gap:12px}
svg{color:#ff733d;width:24px}label{color:#d6dfe7;font-size:14px;font-weight:600}
input,button{display:block;width:100%;border-radius:9px;min-height:50px;padding:12px 14px;font:inherit}
input{margin:7px 0 16px;background:#10161b;color:inherit;border:1px solid #52606e}button{background:#ff733d;color:#14171b;font-weight:750;border:none;cursor:pointer}
button:hover{background:#ff895e}button:focus-visible,input:focus-visible{outline:2px solid #ff7b37;outline-offset:3px}
p{color:#ffb297;margin:0 0 16px;font-size:14px}
</style></head><body><main>
<img alt="Video Games Battle" width="1256" style="height:auto" src="data:image/svg+xml;base64,{$logo}">
<form method="post" action="/_access"><h1><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg>Accès privé</h1>
<p>Votes officiels · Entre le mot de passe du tournoi, puis connecte-toi avec ton compte Gmail. Une seule voix par compte et par duel.</p>
<input type="hidden" name="next" value="{$target}">
<label for="password">Mot de passe</label><input id="password" type="password" name="password" autocomplete="current-password" maxlength="160" required>
{$hint}<button>Entrer dans l’arène &nbsp; →</button></form></main></body></html>
HTML;
    exit;
}
function privateDir(): string {
    $dir=dirname(__DIR__).'/.vgb-tournoi-private';
    if (!is_dir($dir) && !@mkdir($dir,0700) && !is_dir($dir)) throw new RuntimeException('Storage');
    if (is_link($dir) || !is_writable($dir)) throw new RuntimeException('Storage');
    return $dir;
}
function jsonBody(): array {
    if (trim(explode(';', $_SERVER['CONTENT_TYPE']??'')[0])!=='application/json') deny(415,'json_required');
    $raw=file_get_contents('php://input',false,null,0,16385);
    if (strlen($raw)>16384) deny(413,'request_too_large');
    $body=json_decode($raw,true,20);
    if (!is_array($body)) deny(400,'invalid_request');
    return $body;
}
// Setup is possible only once, with a separate 256-bit random activation token.
// Only the token's fingerprint is published. Login uses a different password.
function setup(string $file): never {
    if (file_exists($file)) deny(404,'not_found');
    $body=jsonBody();
    $token=$body['token']??null;
    $pass=$body['password']??null;
    if (!is_string($token)||!hash_equals(VGB_INIT_FINGERPRINT,hash('sha256',$token))) deny(403);
    if (!is_string($pass)||!preg_match('/^[a-zA-Z0-9_-]{24,64}$/D',$pass)) deny(400,'invalid_password');
    if (!extension_loaded('pdo_sqlite') || !extension_loaded('mbstring')) deny(503,'php_extensions_required');
    $hash=password_hash($pass,PASSWORD_BCRYPT,['cost'=>12]);
    $handle=@fopen($file,'xb');
    if (!$handle) deny(409,'already_installed');
    if (fwrite($handle,$hash)!==strlen($hash)) throw new RuntimeException('Storage');
    fclose($handle);
    reply(201,['installed'=>true]);
}
function throttle(string $dir): void {
    $now=time();
    $id=substr(hash('sha256',$_SERVER['REMOTE_ADDR']??'unknown'),0,16);
    $f=fopen($dir.'/throttle.json','c+');
    if (!$f || !flock($f,LOCK_EX)) throw new RuntimeException('Lock');
    $rows=json_decode(stream_get_contents($f),true)?:[];
    $rows=array_filter($rows,fn($entry)=>$entry[0]>$now);
    $rows[$id]??=[$now+600,0];
    $limited=++$rows[$id][1]>10 || count($rows)>4096;
    if(count($rows)<=4096){
        rewind($f);
        ftruncate($f,0);
        fwrite($f,json_encode($rows,JSON_THROW_ON_ERROR));
        fflush($f);
    }
    flock($f,LOCK_UN);
    fclose($f);
    if ($limited) gate('/','Trop de tentatives. Réessaie dans dix minutes.',429);
}
function startSession(): void {
    ini_set('session.use_strict_mode','1');
    ini_set('session.use_only_cookies','1');
    ini_set('session.gc_maxlifetime',(string)VGB_TTL);
    session_name('VGBPrivate');
    session_set_cookie_params(['lifetime'=>VGB_TTL,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
    session_cache_limiter('');
    if (!session_start()) throw new RuntimeException('Session');
}
function serveFile(string $path,string $origin): never {
    $root=__DIR__.'/public';
    if (preg_match(VGB_PAGE,$path)) {
        header('Content-Type: text/html; charset=utf-8');
        echo str_replace(['__PAGE_TITLE__','__OG_URL__','__OG_IMAGE__'],
            ['Video Games Battle · Accès privé',$origin.'/',$origin.'/assets/social.png'],
            file_get_contents($root.'/index.html'));
        exit;
    }
    if (!preg_match('~^/(?:app\.js|i18n\.js|translations\.js|media\.js|style\.css|manifest\.webmanifest|(?:assets|covers)/[a-zA-Z0-9_./-]+)$~D',$path)) deny(404,'not_found');
    $file=realpath($root.$path);
    if (!$file||!str_starts_with($file,$root.'/')||!is_file($file)) deny(404,'not_found');
    $type=VGB_MIME[pathinfo($file,PATHINFO_EXTENSION)]??null;
    if (!$type) deny(404,'not_found');
    header('Content-Type: '.$type);
    readfile($file);
    exit;
}

try {
    $host=strtolower($_SERVER['HTTP_HOST']??'');
    if (!in_array($host,['www.videogamesbattle.com','videogamesbattle.com','tournoi.videogamesbattle.com'],true)) deny(421,'unknown_host');
    $origin='https://'.$host;
    $method=$_SERVER['REQUEST_METHOD'];
    $path=explode('?',$_SERVER['REQUEST_URI'],2)[0];
    $page=(bool)preg_match(VGB_PAGE,$path);
    $target=$page && !str_starts_with($path,'//') ? $path : '/';
    if (rtrim($target,'/')==='/jeux' && ($_GET['selection']??null)==='metacritic') $target='/jeux?selection=metacritic';
    $read=in_array($method,['GET','HEAD'],true);
    if (!$read && $method!=='POST') deny(405,'method_not_allowed');
    // Keep existing chess bookmarks working, without forwarding any user input.
    if ($read && $path==='/play.html') {
        header('Location: https://vgbattle.vercel.app/play.html',true,302);
        exit;
    }
    if (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS']==='off') {
        if (!$read) deny(403,'https_required');
        header('Location: '.$origin.$target,true,302);
        exit;
    }
    if ($read && $host!=='www.videogamesbattle.com') {
        header('Location: https://www.videogamesbattle.com'.$target,true,302);
        exit;
    }
    if (!$read) {
        if ($host!=='www.videogamesbattle.com') deny(403,'invalid_origin');
        if (($_SERVER['HTTP_ORIGIN']??'')!==$origin || ($_SERVER['HTTP_SEC_FETCH_SITE']??'')==='cross-site') deny(403,'invalid_origin');
        if ((int)($_SERVER['CONTENT_LENGTH']??0)>16384) deny(413,'request_too_large');
    }
    $dir=privateDir();
    $credentials=$dir.'/access.hash';
    if ($method==='POST' && $path==='/_install') setup($credentials);
    if (!is_file($credentials)) deny(503,'setup_required');
    $hash=trim(file_get_contents($credentials));
    if (strlen($hash)!==60) deny(503,'setup_required');
    require_once __DIR__.'/google.php';
    $client = vgb_google_client_id($dir);
    $version = hash('sha256', 'gmail-v1'.$hash.$host.$client);
    if ($method==='POST' && $path==='/_access') {
        $pass=$_POST['password']??null;
        $next=$_POST['next']??'/';
        if ($next!=='/jeux?selection=metacritic' && (!is_string($next) || !preg_match(VGB_PAGE,$next) || str_starts_with($next,'//'))) $next='/';
        throttle($dir);
        if (!is_string($pass) || strlen($pass)>64 || str_contains($pass,"\0") || !password_verify($pass,$hash)) gate($next,'Mot de passe incorrect.');
        startSession();
        if (!session_regenerate_id(true)) throw new RuntimeException('Session');
        // Passing the private gate never grants voting rights.
        $_SESSION = ['until'=>time()+VGB_TTL, 'version'=>$version];
        session_write_close();
        header('Location: '.$next,true,303);
        exit;
    }
    if (!isset($_COOKIE['VGBPrivate'])) {
        if ($read && $page) gate($target);
        deny();
    }
    startSession();
    $expire = ['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax'];
    if ($method==='POST' && $path==='/api/auth/logout') {
        $_SESSION=[];
        session_destroy();
        setcookie('VGBPrivate','',$expire);
        reply(200,['ok'=>true]);
    }
    if (($_SESSION['version']??null)!==$version || ($_SESSION['until']??0)<=time()) {
        session_write_close();
        if ($read && $page) gate($target);
        deny();
    }
    if ($client==='') deny(503,'google_not_configured');
    $dbPath=$dir.'/official.sqlite';
    $user=$_SESSION['google_user']??null;
    if (!$user) {
        $login=$method==='POST' && $path==='/api/auth/google';
        if (!$login && !($read && $page)) deny();
        require_once __DIR__.'/legacy.php';
        // Never set a voter cookie. Only an old, still unclaimed cookie can offer a transfer.
        $token=$_COOKIE['__Host-VGBVoter']??null;
        $legacyId=is_string($token) && preg_match('/^[a-f0-9]{64}$/D',$token) ? hash('sha256',$token) : null;
        if (!$login) {
            $legacy=$legacyId ? vgb_legacy_summary($dbPath,$legacyId) : null;
            if ($legacyId && !$legacy) setcookie('__Host-VGBVoter','',$expire);
            $challenge=$_SESSION['login']??[];
            if (($challenge['expires']??0)<=time() || ($challenge['legacy']??null)!==($legacy?$legacyId:null)) {
                $challenge=['nonce'=>bin2hex(random_bytes(32)), 'expires'=>time()+600, 'legacy'=>$legacy?$legacyId:null];
                $_SESSION['login']=$challenge;
            }
            session_write_close();
            require_once __DIR__.'/google-gate.php';
            vgb_google_gate($client,$challenge['nonce'],$legacy);
        }
        // Only a same-origin JSON POST can complete this session's Google challenge.
        $body=jsonBody();
        $challenge=$_SESSION['login']??[];
        if (($challenge['expires']??0)<=time()) deny(401,'login_expired');
        $user=vgb_google_user($dir,$body['credential']??null,$client,$challenge['nonce']);
        if ($challenge['legacy']!==null) {
            if (!is_bool($body['claim']??null)) deny(400,'legacy_choice_required');
            if ($body['claim']) {
                if ($legacyId!==$challenge['legacy'] || !vgb_claim_legacy($dbPath,$legacyId,$user)) {
                    deny(409,'legacy_changed');
                }
                setcookie('__Host-VGBVoter','',$expire);
            }
        }
        if (!session_regenerate_id(true)) throw new RuntimeException('Session');
        $_SESSION=['version'=>$version, 'until'=>time()+VGB_TTL, 'google_user'=>$user];
        session_write_close();
        reply(200,['ok'=>true]);
    }
    session_write_close();
    if ($path==='/api/auth/google') deny(409,'reload_required');
    if (str_starts_with($path,'/api/')) {
        require_once __DIR__.'/tournament.php';
        if (!$read && ($_SERVER['HTTP_X_VGB_EDITION']??'')!=='gmail-v1') deny(409,'reload_required');
        $body=$read?[]:jsonBody();
        $result=vgb_api($dbPath,$method.' '.$path,$user,$body);
        if ($path==='/api/account/export') header('Content-Disposition: attachment; filename="mes-votes-vgb.json"');
        reply(200,$result);
    }
    if ($read) serveFile($path,$origin);
    deny(404,'not_found');
} catch (Throwable $e) {
    $status=$e->getCode();
    if ($e instanceof RuntimeException && in_array($status,[400,401,403,404,409,429],true)) {
        $message=$e->getMessage();
        $response=['error'=>$message];
        if (preg_match('/^[a-z_]+$/D',$message)) $response['code']=$message;
        reply($status,$response);
    }
    reply(503,['code'=>'tournament_unavailable','error'=>'Accès temporairement indisponible.']);
}
