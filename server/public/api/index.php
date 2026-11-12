<?php
declare(strict_types=1);

// REST API. Ответы в JSON, ошибки — { "error": "error.ключ" }, текст подставляет клиент.

require __DIR__ . '/../../src/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

final class HttpError extends Exception
{
    public int $status;
    public string $key;
    public array $extra;

    public function __construct(int $status, string $key, array $extra = [])
    {
        parent::__construct($key);
        $this->status = $status;
        $this->key = $key;
        $this->extra = $extra;
    }
}

function out($data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function body(): array
{
    $raw = file_get_contents('php://input', false, null, 0, MAX_PROJECT_BYTES + 512 * 1024);
    if ($raw === '' || $raw === false) {
        return [];
    }
    $d = json_decode($raw, true);
    if (!is_array($d)) {
        throw new HttpError(400, 'error.validation');
    }
    return $d;
}

function bearer(): ?string
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($h === '' && function_exists('apache_request_headers')) {
        $all = apache_request_headers();
        $h = $all['Authorization'] ?? $all['authorization'] ?? '';
    }
    return preg_match('/^Bearer\s+([a-f0-9]{64})$/i', $h, $m) ? strtolower($m[1]) : null;
}

/** id учётной записи по токену или 401 */
function auth(): int
{
    $t = bearer();
    if ($t === null) {
        throw new HttpError(401, 'error.unauthorized');
    }
    $st = db()->prepare('SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?');
    $st->execute([hash('sha256', $t), now()]);
    $id = $st->fetchColumn();
    if ($id === false) {
        throw new HttpError(401, 'error.unauthorized');
    }
    return (int)$id;
}

function new_session(int $accountId): string
{
    $token = bin2hex(random_bytes(32));
    db()->prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
        ->execute([hash('sha256', $token), $accountId, gmdate('Y-m-d H:i:s', time() + SESSION_DAYS * 86400)]);
    return $token;
}

function clean_nick($v): string
{
    $n = is_string($v) ? trim($v) : '';
    if (!preg_match(NICK_RE, $n)) {
        throw new HttpError(422, 'error.nicknameInvalid');
    }
    return $n;
}

function clean_pin($v): string
{
    $p = is_string($v) ? $v : '';
    if (!preg_match('/^\d{6}$/', $p)) {
        throw new HttpError(422, 'error.pinInvalid');
    }
    return $p;
}

function nick_taken(string $n): bool
{
    $st = db()->prepare('SELECT 1 FROM accounts WHERE nickname = ?');
    $st->execute([$n]);
    return (bool)$st->fetchColumn();
}

function suggest_nick(string $n): ?string
{
    $base = mb_substr($n, 0, 17);
    for ($i = 0; $i < 20; $i++) {
        $cand = $base . random_int(10, 999);
        if (!nick_taken($cand)) {
            return $cand;
        }
    }
    return null;
}

/** Минимальная проверка проекта на сервере; полную схему проверяет клиент при открытии */
function clean_project($data): string
{
    if (!is_array($data) || ($data['format'] ?? null) !== 'kidcode-project' || !is_int($data['version'] ?? null)
        || !is_array($data['scenes'] ?? null) || count($data['scenes']) < 1 || count($data['scenes']) > 6) {
        throw new HttpError(422, 'error.validation');
    }
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > MAX_PROJECT_BYTES) {
        throw new HttpError(413, 'error.tooBig');
    }
    return $json;
}

function clean_thumb($v): ?string
{
    if (!is_string($v) || $v === '') {
        return null;
    }
    if (strlen($v) > MAX_THUMB_BYTES || !preg_match('#^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$#', $v)) {
        return null;
    }
    return $v;
}

function clean_title($v): string
{
    $t = is_string($v) ? trim($v) : '';
    return mb_substr(preg_replace('/[\x00-\x1F\x7F]/u', '', $t) ?? '', 0, 60);
}

function own_project(int $accountId, int $id): array
{
    // Каждый запрос к проекту проверяет владельца
    $st = db()->prepare('SELECT * FROM projects WHERE id = ? AND account_id = ?');
    $st->execute([$id, $accountId]);
    $row = $st->fetch();
    if (!$row) {
        throw new HttpError(404, 'error.notFound');
    }
    return $row;
}

// ───────── Маршруты ─────────

$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = preg_replace('#^.*?/api#', '', $path);
$path = rtrim($path, '/') ?: '/';

try {
    if ($method === 'POST' && $path === '/accounts') {
        if (!rate_limit('register', 10, 3600)) {
            throw new HttpError(429, 'error.rateLimited');
        }
        $b = body();
        $nick = clean_nick($b['nickname'] ?? null);
        $pin = clean_pin($b['pin'] ?? null);
        if (nick_taken($nick)) {
            throw new HttpError(409, 'error.nicknameTaken', ['suggestion' => suggest_nick($nick)]);
        }
        try {
            db()->prepare('INSERT INTO accounts (nickname, pin_hash, created_at, last_login_at) VALUES (?, ?, ?, ?)')
                ->execute([$nick, password_hash($pin, PASSWORD_BCRYPT), now(), now()]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                throw new HttpError(409, 'error.nicknameTaken', ['suggestion' => suggest_nick($nick)]);
            }
            throw $e;
        }
        $id = (int)db()->lastInsertId();
        out(['token' => new_session($id), 'nickname' => $nick], 201);
    }

    if ($method === 'POST' && $path === '/login') {
        if (!rate_limit('login', 60, 3600)) {
            throw new HttpError(429, 'error.rateLimited');
        }
        $b = body();
        $nick = clean_nick($b['nickname'] ?? null);
        $pin = is_string($b['pin'] ?? null) ? $b['pin'] : '';
        $ip = ip_hash();
        // После 5 неверных попыток — блокировка прозвища для этого IP на 15 минут
        $st = db()->prepare('SELECT COUNT(*) FROM login_attempts WHERE nickname = ? AND ip = ? AND attempted_at > ?');
        $st->execute([$nick, $ip, gmdate('Y-m-d H:i:s', time() - LOCK_SECONDS)]);
        if ((int)$st->fetchColumn() >= LOCK_ATTEMPTS) {
            throw new HttpError(429, 'error.locked');
        }
        $st = db()->prepare('SELECT id, nickname, pin_hash FROM accounts WHERE nickname = ?');
        $st->execute([$nick]);
        $acc = $st->fetch();
        if (!$acc || !preg_match('/^\d{6}$/', $pin) || !password_verify($pin, $acc['pin_hash'])) {
            db()->prepare('INSERT INTO login_attempts (nickname, ip, attempted_at) VALUES (?, ?, ?)')->execute([$nick, $ip, now()]);
            throw new HttpError(401, 'error.badCredentials');
        }
        db()->prepare('DELETE FROM login_attempts WHERE nickname = ? AND ip = ?')->execute([$nick, $ip]);
        db()->prepare('UPDATE accounts SET last_login_at = ? WHERE id = ?')->execute([now(), $acc['id']]);
        out(['token' => new_session((int)$acc['id']), 'nickname' => $acc['nickname']]);
    }

    if ($method === 'POST' && $path === '/logout') {
        $t = bearer();
        if ($t !== null) {
            db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $t)]);
        }
        out(['ok' => true]);
    }

    if ($path === '/projects') {
        $acc = auth();
        if ($method === 'GET') {
            $st = db()->prepare('SELECT id, title, thumbnail, updated_at, share_token FROM projects WHERE account_id = ? ORDER BY updated_at DESC');
            $st->execute([$acc]);
            $rows = array_map(static function ($r) {
                $r['id'] = (int)$r['id'];
                $r['share_token'] = $r['share_token'] ?: null;
                return $r;
            }, $st->fetchAll());
            out(['projects' => $rows]);
        }
        if ($method === 'POST') {
            if (!rate_limit('save', 120, 3600)) {
                throw new HttpError(429, 'error.rateLimited');
            }
            $b = body();
            $json = clean_project($b['data'] ?? null);
            $st = db()->prepare('SELECT COUNT(*) FROM projects WHERE account_id = ?');
            $st->execute([$acc]);
            if ((int)$st->fetchColumn() >= MAX_PROJECTS) {
                throw new HttpError(409, 'error.projectLimit');
            }
            db()->prepare('INSERT INTO projects (account_id, title, data, thumbnail, size_bytes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([$acc, clean_title($b['title'] ?? ''), $json, clean_thumb($b['thumbnail'] ?? null), strlen($json), now(), now()]);
            $newId = (int)db()->lastInsertId(); // до stat_inc: тот INSERT сбрасывает lastInsertId
            stat_inc('saves');
            out(['id' => $newId], 201);
        }
    }

    if (preg_match('#^/projects/(\d+)$#', $path, $m)) {
        $acc = auth();
        $id = (int)$m[1];
        $row = own_project($acc, $id);
        if ($method === 'GET') {
            out(['id' => $id, 'title' => $row['title'], 'data' => json_decode($row['data'], true)]);
        }
        if ($method === 'PUT') {
            if (!rate_limit('save', 120, 3600)) {
                throw new HttpError(429, 'error.rateLimited');
            }
            $b = body();
            if (array_key_exists('data', $b)) {
                $json = clean_project($b['data']);
                db()->prepare('UPDATE projects SET title = ?, data = ?, thumbnail = ?, size_bytes = ?, updated_at = ? WHERE id = ? AND account_id = ?')
                    ->execute([clean_title($b['title'] ?? $row['title']), $json, clean_thumb($b['thumbnail'] ?? null) ?? $row['thumbnail'], strlen($json), now(), $id, $acc]);
                stat_inc('saves');
            } else {
                db()->prepare('UPDATE projects SET title = ?, updated_at = ? WHERE id = ? AND account_id = ?')
                    ->execute([clean_title($b['title'] ?? ''), now(), $id, $acc]);
            }
            out(['ok' => true]);
        }
        if ($method === 'DELETE') {
            db()->prepare('DELETE FROM projects WHERE id = ? AND account_id = ?')->execute([$id, $acc]);
            out(['ok' => true]);
        }
    }

    // Ссылка «поделиться»: включить (POST) и выключить (DELETE)
    if (preg_match('#^/projects/(\d+)/share$#', $path, $m)) {
        $acc = auth();
        $id = (int)$m[1];
        $row = own_project($acc, $id);
        if ($method === 'POST') {
            $token = $row['share_token'] ?: bin2hex(random_bytes(16));
            db()->prepare('UPDATE projects SET share_token = ? WHERE id = ? AND account_id = ?')->execute([$token, $id, $acc]);
            out(['token' => $token]);
        }
        if ($method === 'DELETE') {
            db()->prepare('UPDATE projects SET share_token = NULL WHERE id = ? AND account_id = ?')->execute([$id, $acc]);
            out(['ok' => true]);
        }
    }

    // Открыть проект по ссылке учителя. Отдаём только сам проект, без владельца.
    if ($method === 'GET' && preg_match('#^/shared/([a-f0-9]{32})$#', $path, $m)) {
        if (!rate_limit('shared', 300, 3600)) {
            throw new HttpError(429, 'error.rateLimited');
        }
        $st = db()->prepare('SELECT title, data FROM projects WHERE share_token = ?');
        $st->execute([$m[1]]);
        $row = $st->fetch();
        if (!$row) {
            throw new HttpError(404, 'error.shareNotFound');
        }
        out(['title' => $row['title'], 'data' => json_decode($row['data'], true)]);
    }

    if ($method === 'GET' && $path === '/videos') {
        $rows = db()->query('SELECT id, youtube_id, title_ky, title_ru, title_en, topic, lang, duration_sec FROM videos WHERE is_visible = 1 ORDER BY sort_order, id')->fetchAll();
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id'];
            $r['duration_sec'] = (int)$r['duration_sec'];
        }
        out(['videos' => $rows]);
    }

    if ($method === 'GET' && $path === '/assets') {
        $url = rtrim(config()['uploads_url'], '/');
        $rows = db()->query('SELECT id, kind, file_path, name_ky, name_ru, name_en, category FROM assets WHERE is_visible = 1 ORDER BY id')->fetchAll();
        $items = array_map(static function ($r) use ($url) {
            return [
                'id' => 'srv' . $r['id'],
                'kind' => $r['kind'],
                'url' => $url . '/' . rawurlencode($r['file_path']),
                'name_ky' => $r['name_ky'],
                'name_ru' => $r['name_ru'],
                'name_en' => $r['name_en'],
                'category' => $r['category'],
            ];
        }, $rows);
        header('Cache-Control: public, max-age=300');
        out(['items' => $items]);
    }

    if ($method === 'POST' && $path === '/messages') {
        $b = body();
        // Ловушка для ботов: делаем вид, что всё хорошо
        if (!empty($b['website'])) {
            out(['ok' => true]);
        }
        $name = is_string($b['name'] ?? null) ? trim($b['name']) : '';
        $email = is_string($b['email'] ?? null) ? trim($b['email']) : '';
        $subject = $b['subject'] ?? '';
        $text = is_string($b['body'] ?? null) ? trim($b['body']) : '';
        $len = mb_strlen($text);
        if ($name === '' || mb_strlen($name) > 80 || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 120
            || !in_array($subject, ['idea', 'bug', 'question', 'other'], true) || $len < 10 || $len > 2000) {
            throw new HttpError(422, 'error.validation');
        }
        if (!rate_limit('message', 3, 3600)) {
            throw new HttpError(429, 'error.rateLimited');
        }
        db()->prepare('INSERT INTO messages (name, email, subject, body, created_at) VALUES (?, ?, ?, ?, ?)')
            ->execute([$name, $email, $subject, $text, now()]);
        $cfg = config();
        $headers = 'From: ' . $cfg['mail_from'] . "\r\nContent-Type: text/plain; charset=utf-8";
        // Имя и почту пишем в тело письма, а не в заголовки — без инъекций заголовков
        @mail($cfg['admin_email'], '=?UTF-8?B?' . base64_encode('KidCode: ' . $subject) . '?=',
            "Имя: $name\nПочта: $email\nТема: $subject\n\n$text", $headers);
        out(['ok' => true], 201);
    }

    if ($method === 'POST' && $path === '/visit') {
        if (rate_limit('visit', 30, 3600)) {
            stat_inc('visits');
        }
        out(['ok' => true]);
    }

    throw new HttpError(404, 'error.notFound');
} catch (HttpError $e) {
    out(array_merge(['error' => $e->key], $e->extra), $e->status);
} catch (Throwable $e) {
    error_log('[kidcode api] ' . $e->getMessage());
    out(['error' => 'error.server'], 500);
}
