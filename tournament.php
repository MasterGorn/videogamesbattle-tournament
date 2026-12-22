<?php
declare(strict_types=1);

/**
 * Official pool voting. The caller supplies the stable ID of a verified Google account
 * and a private SQLite path outside the web root. No client-supplied identity.
 */
function vgb_api(string $dbPath, string $route, string $userId, array $body): array
{
    if ($userId === '') {
        throw new RuntimeException('access_required', 401);
    }
    if (!in_array($route, [
        'GET /api/state', 'GET /api/account/export', 'POST /api/nominations',
        'POST /api/nominations/support', 'POST /api/vote',
    ], true)) {
        throw new RuntimeException('Page introuvable.', 404);
    }
    try {
        $catalogue = file_get_contents(__DIR__ . '/data/games.json');
        if ($catalogue === false) {
            throw new RuntimeException('Catalogue indisponible.', 503);
        }
        $games = json_decode($catalogue, true, 512, JSON_THROW_ON_ERROR);
        $db = new PDO('sqlite:' . $dbPath, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        $db->exec('PRAGMA busy_timeout=5000');
        $db->exec('PRAGMA foreign_keys=ON');
        return (new VgbPrivateTournament($db, $userId, $games))->request($route, $body);
    } catch (PDOException | JsonException $error) {
        throw new RuntimeException('Tournoi temporairement indisponible.', 503, $error);
    }
}

final class VgbPrivateTournament
{
    private const RULES = [
        'minVotes' => 10000, 'nominationVotes' => 2501, 'minDurationMs' => 14 * 86400000,
        'groups' => 32, 'perGroup' => 8, 'qualifyPerGroup' => 4,
    ];
    private const SLOTS = 3;
    private const RANKED = 250;
    private const GOTY = [
        ['awardYear' => 2027, 'seed' => 254, 'gameId' => null],
        ['awardYear' => 2028, 'seed' => 255, 'gameId' => null],
        ['awardYear' => 2029, 'seed' => 256, 'gameId' => null],
    ];

    private array $ranked;
    private string $digest;
    private int $startedAt;
    private array $selected;
    private int $now;

    public function __construct(private PDO $db, private string $userId, array $games)
    {
        if (count($games) !== 256 || count(array_unique(array_column($games, 'id'))) !== 256
            || array_column($games, 'seed') !== range(1, 256)) {
            throw new RuntimeException('Catalogue incompatible.', 503);
        }
        $this->ranked = array_slice($games, 0, self::RANKED);
        $this->digest = hash('sha256', json_encode(array_map(
            static fn($game) => [$game['id'], $game['seed'], $game['score']], $games
        ), JSON_THROW_ON_ERROR));
    }

    private function query(string $sql, array $params = []): PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($params);
        return $statement;
    }

    public function request(string $route, array $body): array
    {
        $write = str_starts_with($route, 'POST ');
        $new = !$this->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='vgb_private_edition'")->fetchColumn();
        // Serialize the limit check, qualification and opening of duels. Readers use one snapshot.
        $this->db->exec($write || $new ? 'BEGIN IMMEDIATE' : 'BEGIN');
        try {
            $this->now = (int) floor(microtime(true) * 1000);
            if ($new) {
                $this->initialize();
            }
            $edition = $this->query('SELECT started_at, catalogue FROM vgb_private_edition WHERE id=1')->fetch();
            if (!$edition || $edition['catalogue'] !== $this->digest) {
                throw new RuntimeException('Catalogue incompatible avec cette édition.', 503);
            }
            $this->startedAt = $edition['started_at'];
            $this->selected = $this->query('SELECT n.id,n.title,n.platform,n.year,q.seed
                FROM qualifications q JOIN nominations n ON n.id=q.game_id ORDER BY q.seed')->fetchAll();
            if ($write) {
                $this->query('INSERT OR IGNORE INTO users (id,email,created_at) VALUES (?,?,?)',
                    [$this->userId, $this->userId . '@voter.invalid', $this->now]);
                if ($route === 'POST /api/vote') {
                    $this->vote($body);
                } elseif (count($this->selected) >= self::SLOTS) {
                    throw new RuntimeException('nominations_closed', 409);
                } elseif ($route === 'POST /api/nominations') {
                    $this->nominate($body);
                } else {
                    $this->support($body);
                }
            }
            $response = match ($route) {
                'GET /api/account/export' => $this->export(),
                'POST /api/nominations', 'POST /api/nominations/support' => $this->selection(),
                default => $this->state(),
            };
            $this->db->exec('COMMIT');
            return $response;
        } catch (Throwable $error) {
            $this->db->exec('ROLLBACK');
            throw $error;
        }
    }

    private function initialize(): void
    {
        // Another first request may already have initialized this database while we waited.
        $tables = $this->query("SELECT name FROM sqlite_master WHERE type='table'")->fetchAll(PDO::FETCH_COLUMN);
        if (in_array('vgb_private_edition', $tables, true)) {
            return;
        }
        if ($tables) {
            throw new RuntimeException('Base non dédiée à cette édition.', 503);
        }
        $this->db->exec(<<<'SQL'
            CREATE TABLE vgb_private_edition(id INTEGER PRIMARY KEY CHECK(id=1),started_at INTEGER NOT NULL,catalogue TEXT NOT NULL);
            CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,created_at INTEGER NOT NULL);
            CREATE TABLE nominations(id TEXT PRIMARY KEY,title_key TEXT NOT NULL UNIQUE,title TEXT NOT NULL,
                platform TEXT NOT NULL,year INTEGER NOT NULL,user_id TEXT NOT NULL REFERENCES users(id));
            CREATE TABLE nomination_votes(user_id TEXT NOT NULL REFERENCES users(id),
                nomination_id TEXT NOT NULL REFERENCES nominations(id),PRIMARY KEY(user_id,nomination_id));
            CREATE INDEX nomination_votes_candidate ON nomination_votes(nomination_id);
            CREATE TABLE qualifications(seed INTEGER PRIMARY KEY CHECK(seed BETWEEN 251 AND 253),
                game_id TEXT NOT NULL UNIQUE REFERENCES nominations(id));
            CREATE TABLE matches(id TEXT PRIMARY KEY,group_id INTEGER NOT NULL,slot INTEGER NOT NULL,
                game_a TEXT NOT NULL,game_b TEXT,opened_at INTEGER,votes_a INTEGER NOT NULL DEFAULT 0,
                votes_b INTEGER NOT NULL DEFAULT 0,UNIQUE(group_id,slot));
            CREATE TABLE votes(user_id TEXT NOT NULL REFERENCES users(id),match_id TEXT NOT NULL REFERENCES matches(id),
                game_id TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(user_id,match_id));
            SQL);
        $this->query('INSERT INTO vgb_private_edition VALUES (1,?,?)', [$this->now, $this->digest]);
        $insert = $this->db->prepare('INSERT INTO matches(id,group_id,slot,game_a,game_b,opened_at) VALUES (?,?,?,?,?,?)');
        for ($group = 1; $group <= self::RULES['groups']; $group++) {
            $slots = [];
            for ($band = 0; $band < self::RULES['perGroup']; $band++) {
                $index = 32 * $band + ($band % 2 ? 32 - $group : $group - 1);
                $slots[] = $this->ranked[$index]['id'] ?? null;
            }
            $slot = 0;
            for ($a = 0; $a < count($slots); $a++) {
                for ($b = $a + 1; $b < count($slots); $b++) {
                    $id = sprintf('P%02d-%d', $group, ++$slot);
                    $insert->execute([$id, $group, $slot, $slots[$a], $slots[$b], $slots[$b] === null ? null : $this->now]);
                }
            }
        }
    }

    private static function clean(mixed $value): string
    {
        return is_string($value) ? preg_replace('/^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u', '', $value) : '';
    }

    private static function titleKey(string $title): string
    {
        if (class_exists(Normalizer::class)) {
            $title = Normalizer::normalize($title, Normalizer::FORM_KD);
        } else {
            // Common Latin accents on hosts without ext-intl. Do not transliterate non-Latin titles.
            $title = strtr(mb_strtolower($title, 'UTF-8'), [
                'à'=>'a','á'=>'a','â'=>'a','ã'=>'a','ä'=>'a','å'=>'a','ç'=>'c','è'=>'e','é'=>'e','ê'=>'e','ë'=>'e',
                'ì'=>'i','í'=>'i','î'=>'i','ï'=>'i','ñ'=>'n','ò'=>'o','ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
                'ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','ý'=>'y','ÿ'=>'y','š'=>'s','ž'=>'z','ō'=>'o','ū'=>'u',
            ]);
        }
        $title = preg_replace('/\s*\(\d{4}\)\s*$/u', '', mb_strtolower($title, 'UTF-8'));
        return preg_replace('/[^\p{L}\p{N}]/u', '', $title);
    }

    private function nominate(array $body): void
    {
        $title = self::clean($body['title'] ?? null);
        $platform = self::clean($body['platform'] ?? null);
        $year = $body['year'] ?? null;
        $key = self::titleKey($title);
        if ($key === '' || strlen(mb_convert_encoding($title, 'UTF-16LE', 'UTF-8')) > 240
            || $platform === '' || strlen(mb_convert_encoding($platform, 'UTF-16LE', 'UTF-8')) > 120
            || !is_numeric($year) || (int)$year != $year || (int)$year < 1950 || (int)$year > (int)gmdate('Y')) {
            throw new RuntimeException('invalid_nomination', 400);
        }
        foreach ($this->ranked as $game) {
            foreach ([$game['title'], ...($game['aliases'] ?? [])] as $alias) {
                if (self::titleKey($alias) === $key) {
                    throw new RuntimeException('duplicate_nomination', 409);
                }
            }
        }
        if ($this->query('SELECT 1 FROM nominations WHERE title_key=?', [$key])->fetchColumn()) {
            throw new RuntimeException('duplicate_nomination', 409);
        }
        $uuid = random_bytes(16);
        $uuid[6] = chr((ord($uuid[6]) & 0x0f) | 0x40);
        $uuid[8] = chr((ord($uuid[8]) & 0x3f) | 0x80);
        $id = vsprintf('community-%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($uuid), 4));
        $this->query('INSERT INTO nominations VALUES (?,?,?,?,?,?)', [$id, $key, $title, $platform, (int)$year, $this->userId]);
    }

    private function support(array $body): void
    {
        $support = $body['support'] ?? null;
        if (!is_bool($support)) {
            throw new RuntimeException('invalid_nomination', 400);
        }
        $id = is_string($body['id'] ?? null) ? $body['id'] : '';
        $candidate = $this->query('SELECT id,title,platform,year FROM nominations WHERE id=?', [$id])->fetch();
        if (!$candidate) {
            throw new RuntimeException('nomination_missing', 404);
        }
        if (in_array($id, array_column($this->selected, 'id'), true)) {
            throw new RuntimeException('nomination_selected', 409);
        }
        $pair = [$this->userId, $id];
        if (!$support) {
            $this->query('DELETE FROM nomination_votes WHERE user_id=? AND nomination_id=?', $pair);
            return;
        }
        if ($this->query('SELECT 1 FROM nomination_votes WHERE user_id=? AND nomination_id=?', $pair)->fetchColumn()) {
            return;
        }
        if ($this->query('SELECT COUNT(*) FROM nomination_votes WHERE user_id=?', [$this->userId])->fetchColumn() >= self::SLOTS) {
            throw new RuntimeException('nomination_limit', 409);
        }
        $this->query('INSERT INTO nomination_votes VALUES (?,?)', $pair);
        $count = $this->query('SELECT COUNT(*) FROM nomination_votes WHERE nomination_id=?', [$id])->fetchColumn();
        if ($count >= self::RULES['nominationVotes']) {
            $seed = self::RANKED + 1 + count($this->selected);
            $this->query('INSERT INTO qualifications VALUES (?,?)', [$seed, $id]);
            // Ranks 251–253 occupy the last slot of groups 6, 5 and 4. GOTY slots stay pending.
            $opened = $this->query('UPDATE matches SET game_b=?,opened_at=? WHERE group_id=? AND game_b IS NULL',
                [$id, $this->now, 257 - $seed]);
            if ($opened->rowCount() !== 7) {
                throw new RuntimeException('Tirage incompatible.', 503);
            }
            $this->selected[] = $candidate + ['seed' => $seed];
        }
    }

    private function vote(array $body): void
    {
        $id = is_string($body['matchId'] ?? null) ? $body['matchId'] : '';
        $game = is_string($body['gameId'] ?? null) ? $body['gameId'] : '';
        $match = $this->query('SELECT game_a,game_b FROM matches WHERE id=? AND opened_at IS NOT NULL', [$id])->fetch();
        if (!$match) {
            throw new RuntimeException('Ce duel n’est pas ouvert au vote.', 409);
        }
        if ($game !== $match['game_a'] && $game !== $match['game_b']) {
            throw new RuntimeException('Ce jeu ne participe pas à ce duel.', 400);
        }
        if ($this->query('SELECT 1 FROM votes WHERE user_id=? AND match_id=?', [$this->userId, $id])->fetchColumn()) {
            throw new RuntimeException('Ton vote a déjà été enregistré pour ce duel.', 409);
        }
        $this->query('INSERT INTO votes VALUES (?,?,?,?)', [$this->userId, $id, $game, $this->now]);
        $column = $game === $match['game_a'] ? 'votes_a' : 'votes_b';
        $this->query("UPDATE matches SET $column=$column+1 WHERE id=?", [$id]);
    }

    private function selection(): array
    {
        $candidates = $this->query('SELECT n.id,n.title,n.platform,n.year,COUNT(v.user_id) AS votes,
            MAX(CASE WHEN v.user_id=? THEN 1 ELSE 0 END) AS supported
            FROM nominations n LEFT JOIN nomination_votes v ON v.nomination_id=n.id
            GROUP BY n.id ORDER BY votes DESC,n.rowid ASC', [$this->userId])->fetchAll();
        $newGames = array_map(static fn($game) => $game + [
            'score' => null, 'community' => true, 'coverLocal' => '/assets/icon.png',
        ], $this->selected);
        return [
            'games' => array_merge($this->ranked, $newGames),
            'nominations' => ['slots' => self::SLOTS, 'candidates' => $candidates,
                'selected' => array_column($this->selected, 'id'), 'goty' => self::GOTY],
        ];
    }

    private function myVotes(): array
    {
        return $this->query('SELECT match_id,game_id FROM votes WHERE user_id=?', [$this->userId])->fetchAll(PDO::FETCH_KEY_PAIR);
    }

    private function export(): array
    {
        return [
            'votes' => (object)$this->myVotes(),
            'nominations' => $this->query('SELECT id,title,platform,year FROM nominations WHERE user_id=?', [$this->userId])->fetchAll(),
            'nominationVotes' => $this->query('SELECT nomination_id FROM nomination_votes WHERE user_id=?', [$this->userId])->fetchAll(),
        ];
    }

    private static function score(array &$rows, string $gameId, int $own, int $other): void
    {
        $row = &$rows[$gameId];
        $row['played']++;
        $row['totalVotes'] += $own;
        if ($own === $other) {
            return;
        }
        $close = max($own, $other) * 100 <= ($own + $other) * 55;
        if ($own > $other) {
            $row['wins']++;
            $row['points'] += $close ? 2 : 3;
        } elseif ($close) {
            $row['points']++;
        }
    }

    private static function bracketPreview(array $qualified): array
    {
        if (!$qualified) {
            return [];
        }
        $order = [1, 2];
        while (count($order) < self::RULES['groups'] * self::RULES['qualifyPerGroup']) {
            $sum = count($order) * 2 + 1;
            $next = [];
            foreach ($order as $seed) {
                $next[] = $seed;
                $next[] = $sum - $seed;
            }
            $order = $next;
        }
        $pairs = [];
        foreach (array_chunk($order, 2) as $index => [$a, $b]) {
            $pairs[] = ['id' => 'W1-' . ($index + 1), 'gameA' => $qualified[$a - 1] ?? null, 'gameB' => $qualified[$b - 1] ?? null];
        }
        return $pairs;
    }

    private function state(): array
    {
        $selection = $this->selection();
        $mine = $this->myVotes();
        $groups = [];
        $rows = [];
        foreach ($selection['games'] as $game) {
            $offset = ($game['seed'] - 1) % 32;
            $groupId = intdiv($game['seed'] - 1, 32) % 2 ? 32 - $offset : $offset + 1;
            $rows[$groupId][$game['id']] = ['gameId' => $game['id'], 'seed' => $game['seed'],
                'points' => 0, 'played' => 0, 'wins' => 0, 'totalVotes' => 0];
        }
        $reached = array_fill(1, self::RULES['groups'], 0);
        $matches = [];
        $open = $votes = 0;
        foreach ($this->query('SELECT * FROM matches ORDER BY group_id,slot') as $m) {
            $id = $m['id'];
            $groupId = $m['group_id'];
            $active = $m['opened_at'] !== null;
            $total = $m['votes_a'] + $m['votes_b'];
            $quota = $total >= self::RULES['minVotes'];
            $votes += $total;
            if ($active) {
                $open++;
                if ($quota) {
                    $reached[$groupId]++;
                    self::score($rows[$groupId], $m['game_a'], $m['votes_a'], $m['votes_b']);
                    self::score($rows[$groupId], $m['game_b'], $m['votes_b'], $m['votes_a']);
                }
            }
            $matches[] = [
                'id' => $id, 'stage' => 'pool', 'groupId' => $groupId, 'round' => 1, 'index' => $m['slot'],
                'gameA' => $m['game_a'], 'gameB' => $m['game_b'], 'sourceA' => null, 'sourceB' => null,
                'status' => $active ? 'open' : 'pending', 'openedAt' => $m['opened_at'], 'closedAt' => null,
                'votesA' => isset($mine[$id]) ? $m['votes_a'] : null, 'votesB' => isset($mine[$id]) ? $m['votes_b'] : null,
                'winner' => null, 'loser' => null, 'total' => $total, 'quotaReached' => $quota,
            ];
        }
        $qualified = [];
        foreach ($rows as $groupId => $standing) {
            usort($standing, static fn($a, $b) => ($b['points'] <=> $a['points'])
                ?: ($b['totalVotes'] <=> $a['totalVotes']) ?: ($a['seed'] <=> $b['seed']));
            $ready = $reached[$groupId] === 28;
            $groups[] = ['id' => $groupId, 'complete' => false, 'ready' => $ready, 'reached' => $reached[$groupId],
                'closed' => 0, 'rows' => $standing];
            if ($ready) {
                foreach (array_slice($standing, 0, self::RULES['qualifyPerGroup']) as $row) {
                    $qualified[$row['seed']] = $row['gameId'];
                }
            }
        }
        ksort($qualified, SORT_NUMERIC);
        $provisional = array_values($qualified);
        // Award assignment is handled separately. Three groups necessarily remain incomplete.
        return [
            'phase' => 'community', 'provisional' => $provisional, 'provisionalMatches' => self::bracketPreview($provisional),
            'startedAt' => $this->startedAt, 'champion' => null, 'rules' => self::RULES, 'groups' => $groups,
            'qualified' => [], 'myVotes' => (object)$mine,
            'stats' => ['votes' => $votes, 'voters' => $this->query('SELECT COUNT(DISTINCT user_id) FROM votes')->fetchColumn(),
                'closed' => 0, 'open' => $open],
            'matches' => $matches,
            'ok' => true, 'officialVotes' => true, 'user' => ['email' => 'Participant'], 'development' => false,
            'turnstileSiteKey' => null, 'contact' => null, 'catalogueDate' => '2026-11-11', 'sponsors' => (object)[], 'ads' => (object)[],
        ] + $selection;
    }
}
