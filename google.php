<?php
declare(strict_types=1);

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// The OVH Git deployment has no Composer build step. Keep the upstream files unmodified.
foreach (['JWTExceptionWithPayloadInterface', 'BeforeValidException', 'ExpiredException',
          'SignatureInvalidException', 'Key', 'JWT'] as $class) {
    require_once __DIR__ . '/third_party/php-jwt/' . $class . '.php';
}

function vgb_google_client_id(string $dir): string
{
    // Public web client ID used by the Google button. No client secret is needed.
    $id = getenv('VGB_GOOGLE_CLIENT_ID');
    if ($id === false) {
        $id = is_file($dir . '/google-client-id.txt')
            ? trim((string)file_get_contents($dir . '/google-client-id.txt'))
            : '992401129029-rv08lb5l4j2s06fn714cuk4r1rgrfgi9.apps.googleusercontent.com';
    }
    return preg_match('/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/D', $id) ? $id : '';
}

// No tokens, email addresses or request parameters are ever sent to this URL.
function vgb_fetch_google_certs(): array
{
    $url = 'https://www.googleapis.com/oauth2/v1/certs';
    if (function_exists('curl_init') && function_exists('curl_exec')) {
        $request = curl_init($url);
        curl_setopt_array($request, [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6, CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $raw = curl_exec($request);
        if (!is_string($raw) || curl_getinfo($request, CURLINFO_RESPONSE_CODE) !== 200) {
            throw new RuntimeException('google_unavailable', 503);
        }
        $size = curl_getinfo($request, CURLINFO_HEADER_SIZE);
        $headers = substr($raw, 0, $size);
        $body = substr($raw, $size);
    } else {
        $context = stream_context_create([
            'http' => ['timeout' => 6, 'follow_location' => 0],
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
        ]);
        $body = @file_get_contents($url, false, $context, 0, 65537);
        $lines = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : ($http_response_header ?? []);
        if (!is_string($body) || !preg_match('~^HTTP/\S+ 200\b~', $lines[0] ?? '')) {
            throw new RuntimeException('google_unavailable', 503);
        }
        $headers = implode("\n", $lines);
    }
    $certs = strlen($body) <= 65536 ? json_decode($body, true, 4) : null;
    if (!is_array($certs) || !$certs) throw new RuntimeException('google_unavailable', 503);
    foreach ($certs as $pem) {
        if (!is_string($pem) || !openssl_x509_read($pem)) throw new RuntimeException('google_unavailable', 503);
    }
    $ttl = preg_match('/^cache-control:.*?\bmax-age=(\d+)/im', $headers, $m) ? min(86400, (int)$m[1]) : 300;
    if (preg_match('/^age:\s*(\d+)/im', $headers, $m)) $ttl -= (int)$m[1];
    return ['expires' => time() + max(0, $ttl), 'certs' => $certs];
}

function vgb_google_keys(string $dir): array
{
    $file = fopen($dir . '/google-certs.json', 'c+');
    if (!$file || !flock($file, LOCK_EX)) throw new RuntimeException('google_unavailable', 503);
    try {
        $record = json_decode(stream_get_contents($file), true, 5);
        if (($record['expires'] ?? 0) <= time() || empty($record['certs'])) {
            $record = vgb_fetch_google_certs();
            $json = json_encode($record, JSON_THROW_ON_ERROR);
            rewind($file);
            if (!ftruncate($file, 0) || fwrite($file, $json) !== strlen($json) || !fflush($file)) {
                throw new RuntimeException('google_unavailable', 503);
            }
        }
        $keys = [];
        foreach ($record['certs'] as $kid => $pem) $keys[$kid] = new Key($pem, 'RS256');
        return $keys;
    } finally {
        fclose($file);
    }
}

// Return only a tournament-specific pseudonym. The email check limits entry to Gmail.
// Account identity always comes from Google's verified subject, never a browser-provided id.
function vgb_google_user(string $dir, mixed $credential, string $client, string $nonce): string
{
    if ($client === '' || $nonce === '' || !is_string($credential) || strlen($credential) > 12288
        || !preg_match('/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/D', $credential)) {
        throw new RuntimeException('invalid_google_token', 401);
    }
    $keys = vgb_google_keys($dir);
    try {
        $claims = JWT::decode($credential, $keys);
    } catch (UnexpectedValueException | DomainException | InvalidArgumentException | TypeError $error) {
        throw new RuntimeException('invalid_google_token', 401, $error);
    }
    if (!in_array($claims->iss ?? null, ['accounts.google.com', 'https://accounts.google.com'], true)
        || ($claims->aud ?? null) !== $client || (isset($claims->azp) && $claims->azp !== $client)
        || !is_int($claims->exp ?? null) || !is_int($claims->iat ?? null)
        || $claims->iat > time() || $claims->exp <= time() || $claims->exp <= $claims->iat
        || !is_string($claims->nonce ?? null) || !hash_equals($nonce, $claims->nonce)
        || !is_string($claims->sub ?? null) || !preg_match('/^[\x21-\x7e]{1,255}$/D', $claims->sub)) {
        throw new RuntimeException('invalid_google_token', 401);
    }
    if (($claims->email_verified ?? null) !== true || !is_string($claims->email ?? null)
        || !preg_match('/^[^\s@]+@gmail\.com$/iD', $claims->email)) {
        throw new RuntimeException('gmail_required', 403);
    }
    return 'g_' . hash('sha256', 'videogamesbattle.com:google:' . $claims->sub);
}
