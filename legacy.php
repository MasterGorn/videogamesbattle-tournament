<?php
declare(strict_types=1);

// The controller derives the first ID from the old cookie, and the second from verified Google claims.
function vgb_legacy_db(string $dbPath, string $legacyId, bool $write): ?PDO
{
    if (!preg_match('/^[a-f0-9]{64}$/D', $legacyId)) {
        throw new RuntimeException('legacy_unavailable', 503);
    }
    if (!file_exists($dbPath)) {
        return null;
    }
    $db = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::SQLITE_ATTR_OPEN_FLAGS => $write ? PDO::SQLITE_OPEN_READWRITE : PDO::SQLITE_OPEN_READONLY,
    ]);
    $db->exec('PRAGMA busy_timeout=5000');
    $db->exec('PRAGMA foreign_keys=ON');
    return $db;
}

function vgb_legacy_counts(PDO $db, string $legacyId): ?array
{
    $query = $db->prepare('SELECT
        (SELECT COUNT(*) FROM votes WHERE user_id=u.id) AS votes,
        (SELECT COUNT(*) FROM nominations WHERE user_id=u.id) AS nominations,
        (SELECT COUNT(*) FROM nomination_votes WHERE user_id=u.id) AS supports
        FROM users u WHERE u.id=? AND EXISTS (SELECT 1 FROM vgb_private_edition WHERE id=1)');
    $query->execute([$legacyId]);
    $counts = $query->fetch(PDO::FETCH_ASSOC);
    return $counts && array_sum($counts) > 0 ? array_map('intval', $counts) : null;
}

function vgb_legacy_summary(string $dbPath, string $legacyId): ?array
{
    try {
        $db = vgb_legacy_db($dbPath, $legacyId, false);
        return $db ? vgb_legacy_counts($db, $legacyId) : null;
    } catch (Throwable $e) {
        throw new RuntimeException('legacy_unavailable', 503, $e);
    }
}

function vgb_claim_legacy(string $dbPath, string $legacyId, string $googleId): bool
{
    if (!preg_match('/^g_[a-f0-9]{64}$/D', $googleId)) {
        throw new RuntimeException('legacy_unavailable', 503);
    }
    $locked = false;
    try {
        $db = vgb_legacy_db($dbPath, $legacyId, true);
        if (!$db) {
            return false;
        }
        // Recheck ownership and limits under the same writer lock used for new ballots.
        $db->exec('BEGIN IMMEDIATE');
        $locked = true;
        if (!vgb_legacy_counts($db, $legacyId)) {
            $db->exec('ROLLBACK');
            return false;
        }
        $conflict = $db->prepare('SELECT EXISTS (
            SELECT 1 FROM votes a JOIN votes b USING(match_id) WHERE a.user_id=? AND b.user_id=?
        ) OR (SELECT COUNT(*) > 3 OR COUNT(*) != COUNT(DISTINCT nomination_id)
            FROM nomination_votes WHERE user_id IN (?, ?))');
        $conflict->execute([$legacyId, $googleId, $legacyId, $googleId]);
        if ($conflict->fetchColumn()) {
            throw new RuntimeException('legacy_conflict', 409);
        }
        $db->prepare('INSERT INTO users(id,email,created_at)
            SELECT ?,?,created_at FROM users WHERE id=? ON CONFLICT(id) DO NOTHING')
            ->execute([$googleId, $googleId . '@voter.invalid', $legacyId]);
        // Change only ownership. Match scores, candidate IDs and ballot timestamps stay intact.
        foreach (['votes', 'nominations', 'nomination_votes'] as $table) {
            $db->prepare("UPDATE $table SET user_id=? WHERE user_id=?")->execute([$googleId, $legacyId]);
        }
        $db->prepare('DELETE FROM users WHERE id=?')->execute([$legacyId]);
        $db->exec('COMMIT');
        return true;
    } catch (Throwable $e) {
        if ($locked) {
            try {
                $db->exec('ROLLBACK');
            } catch (Throwable $rollback) {
                // Some SQLite errors already roll back the whole transaction.
                throw new RuntimeException('legacy_unavailable', 503, $rollback);
            }
        }
        if ($e instanceof RuntimeException && $e->getCode() === 409 && $e->getMessage() === 'legacy_conflict') {
            throw $e;
        }
        throw new RuntimeException('legacy_unavailable', 503, $e);
    }
}
