<?php
declare(strict_types=1);

// Общие помощники для API и админ-панели.

function config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/../config/config.php';
        if (!is_file($file)) {
            throw new RuntimeException('config/config.php is missing');
        }
        $cfg = require $file;
    }
    return $cfg;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config()['db'];
        $pdo = new PDO($c['dsn'], $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    return $pdo;
}

/** IP не храним как есть: только HMAC с секретом сервера */
function ip_hash(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return hash_hmac('sha256', $ip, config()['secret']);
}

function now(): string
{
    return gmdate('Y-m-d H:i:s');
}

/** Не больше $max событий в корзине $bucket за $seconds с одного IP */
function rate_limit(string $bucket, int $max, int $seconds): bool
{
    $ip = ip_hash();
    $st = db()->prepare('SELECT COUNT(*) FROM rate_limits WHERE bucket = ? AND ip = ? AND created_at > ?');
    $st->execute([$bucket, $ip, gmdate('Y-m-d H:i:s', time() - $seconds)]);
    if ((int)$st->fetchColumn() >= $max) {
        return false;
    }
    db()->prepare('INSERT INTO rate_limits (bucket, ip, created_at) VALUES (?, ?, ?)')->execute([$bucket, $ip, now()]);
    return true;
}

function stat_inc(string $field): void
{
    if (!in_array($field, ['visits', 'saves'], true)) {
        return;
    }
    db()->prepare("INSERT INTO daily_stats (day, $field) VALUES (UTC_DATE(), 1) ON DUPLICATE KEY UPDATE $field = $field + 1")->execute();
}

function h(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

const NICK_RE = '/^[\p{L}\p{N}_-]{3,20}$/u';
const LOCK_ATTEMPTS = 5;
const LOCK_SECONDS = 15 * 60;
const SESSION_DAYS = 30;
const MAX_PROJECTS = 30;
const MAX_PROJECT_BYTES = 5 * 1024 * 1024;
const MAX_THUMB_BYTES = 200 * 1024;
