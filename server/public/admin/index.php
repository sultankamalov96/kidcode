<?php
declare(strict_types=1);

// Админ-панель. Вход и все проверки — только на сервере.

require __DIR__ . '/../../src/bootstrap.php';
require __DIR__ . '/../../src/svg_sanitize.php';

session_name('kc_admin');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/admin',
    'httponly' => true,
    'secure' => (bool)(config()['secure_cookies'] ?? true),
    'samesite' => 'Strict',
]);
session_start();

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; script-src 'none'; frame-ancestors 'none'; form-action 'self'");
header('Cache-Control: no-store');

if (empty($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . h($_SESSION['csrf']) . '">';
}

function check_csrf(): void
{
    if (!hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? ''))) {
        http_response_code(403);
        exit('CSRF');
    }
}

function redirect(string $to, string $flash = ''): void
{
    if ($flash !== '') {
        $_SESSION['flash'] = $flash;
    }
    header('Location: /admin/?' . $to);
    exit;
}

$section = preg_replace('/[^a-z]/', '', $_GET['s'] ?? 'videos');
$isAdmin = !empty($_SESSION['admin_id']);

// ───── Вход и выход ─────
if (($_POST['action'] ?? '') === 'login') {
    check_csrf();
    $err = '';
    if (!rate_limit('admin', 10, 900)) {
        $err = 'Слишком много попыток. Подождите 15 минут.';
    } else {
        $st = db()->prepare('SELECT id, password_hash FROM admins WHERE login = ?');
        $st->execute([(string)($_POST['login'] ?? '')]);
        $a = $st->fetch();
        if ($a && password_verify((string)($_POST['password'] ?? ''), $a['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['admin_id'] = (int)$a['id'];
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            redirect('s=videos');
        }
        $err = 'Неверный логин или пароль.';
    }
    $_SESSION['flash'] = $err;
    header('Location: /admin/');
    exit;
}
if (($_POST['action'] ?? '') === 'logout') {
    check_csrf();
    $_SESSION = [];
    session_destroy();
    header('Location: /admin/');
    exit;
}

$flash = $_SESSION['flash'] ?? '';
unset($_SESSION['flash']);

if (!$isAdmin) {
    layout('Вход', function () use ($flash) { ?>
        <form method="post" class="card narrow">
            <h1>Админ-панель</h1>
            <?php if ($flash): ?><p class="err"><?= h($flash) ?></p><?php endif ?>
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="login">
            <label>Логин <input name="login" required autocomplete="username"></label>
            <label>Пароль <input name="password" type="password" required autocomplete="current-password"></label>
            <button>Войти</button>
        </form>
    <?php }, false);
    exit;
}

// ───── Действия ─────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf();
    $a = (string)($_POST['action'] ?? '');
    $id = (int)($_POST['id'] ?? 0);
    $pdo = db();
    switch ($a) {
        case 'video_save':
            $f = [
                trim((string)$_POST['youtube_id']), trim((string)$_POST['title_ky']), trim((string)$_POST['title_ru']),
                trim((string)$_POST['title_en']), (string)$_POST['topic'], (string)$_POST['lang'],
                max(0, (int)$_POST['duration_sec']), (int)$_POST['sort_order'], isset($_POST['is_visible']) ? 1 : 0,
            ];
            // Ссылку целиком тоже принимаем: вытаскиваем id
            if (preg_match('~(?:v=|youtu\.be/|embed/)([A-Za-z0-9_-]{11})~', $f[0], $m)) {
                $f[0] = $m[1];
            }
            if (!preg_match('/^[A-Za-z0-9_-]{11}$/', $f[0]) || !in_array($f[4], ['first_steps', 'motion', 'looks', 'sound', 'events', 'projects'], true)
                || !in_array($f[5], ['ky', 'ru', 'en'], true)) {
                redirect('s=videos', 'Проверьте id ролика, тему и язык.');
            }
            if ($id) {
                $pdo->prepare('UPDATE videos SET youtube_id=?, title_ky=?, title_ru=?, title_en=?, topic=?, lang=?, duration_sec=?, sort_order=?, is_visible=? WHERE id=?')
                    ->execute([...$f, $id]);
            } else {
                $pdo->prepare('INSERT INTO videos (youtube_id, title_ky, title_ru, title_en, topic, lang, duration_sec, sort_order, is_visible) VALUES (?,?,?,?,?,?,?,?,?)')
                    ->execute($f);
            }
            redirect('s=videos', 'Сохранено.');
        case 'video_delete':
            $pdo->prepare('DELETE FROM videos WHERE id=?')->execute([$id]);
            redirect('s=videos', 'Удалено.');
        case 'video_toggle':
            $pdo->prepare('UPDATE videos SET is_visible = 1 - is_visible WHERE id=?')->execute([$id]);
            redirect('s=videos');
        case 'video_move':
            $dir = ($_POST['dir'] ?? '') === 'up' ? -15 : 15;
            $pdo->prepare('UPDATE videos SET sort_order = sort_order + ? WHERE id=?')->execute([$dir, $id]);
            // Перенумеровываем, чтобы порядок оставался плотным
            $rows = $pdo->query('SELECT id FROM videos ORDER BY sort_order, id')->fetchAll(PDO::FETCH_COLUMN);
            $up = $pdo->prepare('UPDATE videos SET sort_order=? WHERE id=?');
            foreach ($rows as $i => $vid) {
                $up->execute([$i * 10, $vid]);
            }
            redirect('s=videos');

        case 'asset_upload':
            $kind = (string)($_POST['kind'] ?? '');
            $file = $_FILES['file'] ?? null;
            if (!in_array($kind, ['character', 'background', 'sound'], true) || !$file || $file['error'] !== UPLOAD_ERR_OK) {
                redirect('s=library', 'Файл не загружен.');
            }
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($file['tmp_name']);
            $allowed = $kind === 'sound'
                ? ['audio/mpeg' => 'mp3']
                : ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/svg+xml' => 'svg', 'text/xml' => 'svg', 'application/xml' => 'svg', 'text/plain' => 'svg'];
            $max = $kind === 'sound' ? 100 * 1024 : 2 * 1024 * 1024;
            if (!isset($allowed[$mime]) || $file['size'] > $max) {
                redirect('s=library', $kind === 'sound' ? 'Нужен MP3 до 100 КБ.' : 'Нужна картинка PNG, JPG или SVG до 2 МБ.');
            }
            $ext = $allowed[$mime];
            $content = file_get_contents($file['tmp_name']);
            if ($ext === 'svg') {
                $content = sanitize_svg((string)$content);
                if ($content === null) {
                    redirect('s=library', 'SVG не прошёл проверку.');
                }
            } elseif ($kind !== 'sound' && @getimagesize($file['tmp_name']) === false) {
                redirect('s=library', 'Файл не похож на картинку.');
            }
            $name = $kind . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
            $dir = rtrim(config()['uploads_dir'], '/');
            if (!is_dir($dir)) {
                mkdir($dir, 0755, true);
            }
            file_put_contents($dir . '/' . $name, $content);
            $cat = preg_replace('/[^a-z_]/', '', (string)($_POST['category'] ?? 'things')) ?: 'things';
            $pdo->prepare('INSERT INTO assets (kind, file_path, name_ky, name_ru, name_en, category, is_visible) VALUES (?,?,?,?,?,?,1)')
                ->execute([$kind, $name, mb_substr(trim((string)$_POST['name_ky']), 0, 80), mb_substr(trim((string)$_POST['name_ru']), 0, 80), mb_substr(trim((string)$_POST['name_en']), 0, 80), $cat]);
            redirect('s=library', 'Загружено.');
        case 'asset_save':
            $cat = preg_replace('/[^a-z_]/', '', (string)($_POST['category'] ?? 'things')) ?: 'things';
            $pdo->prepare('UPDATE assets SET name_ky=?, name_ru=?, name_en=?, category=? WHERE id=?')
                ->execute([mb_substr(trim((string)$_POST['name_ky']), 0, 80), mb_substr(trim((string)$_POST['name_ru']), 0, 80), mb_substr(trim((string)$_POST['name_en']), 0, 80), $cat, $id]);
            redirect('s=library', 'Сохранено.');
        case 'asset_toggle':
            $pdo->prepare('UPDATE assets SET is_visible = 1 - is_visible WHERE id=?')->execute([$id]);
            redirect('s=library');
        case 'asset_delete':
            $st = $pdo->prepare('SELECT file_path FROM assets WHERE id=?');
            $st->execute([$id]);
            $fp = $st->fetchColumn();
            if ($fp && preg_match('/^[a-z]+_[a-f0-9]{16}\.(png|jpg|svg|mp3)$/', $fp)) {
                @unlink(rtrim(config()['uploads_dir'], '/') . '/' . $fp);
            }
            $pdo->prepare('DELETE FROM assets WHERE id=?')->execute([$id]);
            redirect('s=library', 'Удалено.');

        case 'msg_done':
            $pdo->prepare('UPDATE messages SET is_done = 1 - is_done WHERE id=?')->execute([$id]);
            redirect('s=messages');
        case 'msg_delete':
            $pdo->prepare('DELETE FROM messages WHERE id=?')->execute([$id]);
            redirect('s=messages', 'Удалено.');

        case 'acc_reset':
            // Новый код показываем один раз: администратор передаёт его учителю
            $pin = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $pdo->prepare('UPDATE accounts SET pin_hash=? WHERE id=?')->execute([password_hash($pin, PASSWORD_BCRYPT), $id]);
            $pdo->prepare('DELETE FROM sessions WHERE account_id=?')->execute([$id]);
            $st = $pdo->prepare('SELECT nickname FROM accounts WHERE id=?');
            $st->execute([$id]);
            $nick = (string)$st->fetchColumn();
            $pdo->prepare('DELETE FROM login_attempts WHERE nickname=?')->execute([$nick]);
            redirect('s=accounts&q=' . rawurlencode($nick), "Новый код для «{$nick}»: {$pin}. Передайте его учителю, больше он показан не будет.");
        case 'acc_delete':
            $pdo->prepare('DELETE FROM accounts WHERE id=?')->execute([$id]);
            redirect('s=accounts', 'Учётная запись удалена вместе с проектами.');
    }
    redirect('s=' . $section);
}

// ───── Страницы ─────
$topics = ['first_steps' => 'Первые шаги', 'motion' => 'Движение', 'looks' => 'Вид', 'sound' => 'Звук', 'events' => 'События', 'projects' => 'Проекты'];

layout('Админ-панель', function () use ($section, $flash, $topics) {
    $pdo = db();
    if ($flash) {
        echo '<p class="flash">' . h($flash) . '</p>';
    }
    if ($section === 'videos') {
        $edit = null;
        if (!empty($_GET['edit'])) {
            $st = $pdo->prepare('SELECT * FROM videos WHERE id=?');
            $st->execute([(int)$_GET['edit']]);
            $edit = $st->fetch() ?: null;
        }
        $rows = $pdo->query('SELECT * FROM videos ORDER BY sort_order, id')->fetchAll();
        $counts = $pdo->query('SELECT lang, COUNT(*) c FROM videos WHERE is_visible=1 GROUP BY lang')->fetchAll(PDO::FETCH_KEY_PAIR);
        ?>
        <h1>Видеоуроки</h1>
        <p class="muted">Видимых: кыргызский — <?= (int)($counts['ky'] ?? 0) ?>, русский — <?= (int)($counts['ru'] ?? 0) ?>, английский — <?= (int)($counts['en'] ?? 0) ?>. К запуску нужно не меньше 6 на каждом языке.</p>
        <form method="post" class="card grid">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="video_save">
            <input type="hidden" name="id" value="<?= (int)($edit['id'] ?? 0) ?>">
            <label>YouTube id или ссылка <input name="youtube_id" required value="<?= h($edit['youtube_id'] ?? '') ?>"></label>
            <label>Название (кырг.) <input name="title_ky" value="<?= h($edit['title_ky'] ?? '') ?>"></label>
            <label>Название (рус.) <input name="title_ru" value="<?= h($edit['title_ru'] ?? '') ?>"></label>
            <label>Название (англ.) <input name="title_en" value="<?= h($edit['title_en'] ?? '') ?>"></label>
            <label>Тема <select name="topic"><?php foreach ($topics as $k => $v): ?><option value="<?= $k ?>" <?= ($edit['topic'] ?? '') === $k ? 'selected' : '' ?>><?= $v ?></option><?php endforeach ?></select></label>
            <label>Язык ролика <select name="lang"><?php foreach (['ky' => 'Кыргызский', 'ru' => 'Русский', 'en' => 'Английский'] as $k => $v): ?><option value="<?= $k ?>" <?= ($edit['lang'] ?? '') === $k ? 'selected' : '' ?>><?= $v ?></option><?php endforeach ?></select></label>
            <label>Длительность, сек <input name="duration_sec" type="number" min="0" value="<?= (int)($edit['duration_sec'] ?? 0) ?>"></label>
            <label>Порядок <input name="sort_order" type="number" value="<?= (int)($edit['sort_order'] ?? (count($rows) * 10)) ?>"></label>
            <label class="check"><input type="checkbox" name="is_visible" <?= ($edit['is_visible'] ?? 1) ? 'checked' : '' ?>> Показывать</label>
            <button><?= $edit ? 'Сохранить' : 'Добавить' ?></button>
        </form>
        <table>
            <tr><th></th><th>Название</th><th>Тема</th><th>Язык</th><th>Время</th><th></th></tr>
            <?php foreach ($rows as $r): ?>
            <tr class="<?= $r['is_visible'] ? '' : 'hidden' ?>">
                <td><img src="https://i.ytimg.com/vi/<?= h($r['youtube_id']) ?>/default.jpg" width="80" alt=""></td>
                <td><?= h($r['title_ru'] ?: $r['title_ky'] ?: $r['title_en']) ?></td>
                <td><?= h($topics[$r['topic']] ?? $r['topic']) ?></td>
                <td><?= h($r['lang']) ?></td>
                <td><?= intdiv((int)$r['duration_sec'], 60) ?>:<?= str_pad((string)((int)$r['duration_sec'] % 60), 2, '0', STR_PAD_LEFT) ?></td>
                <td class="actions">
                    <a href="?s=videos&edit=<?= (int)$r['id'] ?>">Изменить</a>
                    <?= btn('video_move', (int)$r['id'], '↑', ['dir' => 'up']) ?><?= btn('video_move', (int)$r['id'], '↓', ['dir' => 'down']) ?>
                    <?= btn('video_toggle', (int)$r['id'], $r['is_visible'] ? 'Скрыть' : 'Показать') ?>
                    <?= btn('video_delete', (int)$r['id'], 'Удалить', [], true) ?>
                </td>
            </tr>
            <?php endforeach ?>
        </table>
        <?php
    } elseif ($section === 'library') {
        $rows = $pdo->query('SELECT * FROM assets ORDER BY kind, id DESC')->fetchAll();
        $cats = ['animals', 'local', 'people', 'fantasy', 'transport', 'food', 'things', 'backgrounds', 'sounds'];
        ?>
        <h1>Библиотека</h1>
        <p class="muted">Встроенные персонажи, фоны и звуки лежат в коде редактора. Здесь добавляются дополнительные. Права на файл должны быть оформлены — внесите его в реестр контента.</p>
        <form method="post" enctype="multipart/form-data" class="card grid">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="asset_upload">
            <label>Тип <select name="kind"><option value="character">Персонаж</option><option value="background">Фон 4:3</option><option value="sound">Звук MP3</option></select></label>
            <label>Файл <input type="file" name="file" required accept=".png,.jpg,.jpeg,.svg,.mp3"></label>
            <label>Название (кырг.) <input name="name_ky" required></label>
            <label>Название (рус.) <input name="name_ru" required></label>
            <label>Название (англ.) <input name="name_en" required></label>
            <label>Категория <select name="category"><?php foreach ($cats as $c): ?><option><?= $c ?></option><?php endforeach ?></select></label>
            <button>Загрузить</button>
        </form>
        <table>
            <tr><th></th><th>Тип</th><th>Названия и категория</th><th></th></tr>
            <?php foreach ($rows as $r): $url = rtrim(config()['uploads_url'], '/') . '/' . rawurlencode($r['file_path']); ?>
            <tr class="<?= $r['is_visible'] ? '' : 'hidden' ?>">
                <td><?= $r['kind'] === 'sound' ? '<span>♪</span>' : '<img src="' . h($url) . '" width="64" alt="">' ?></td>
                <td><?= h($r['kind']) ?></td>
                <td>
                    <form method="post" class="inline">
                        <?= csrf_field() ?><input type="hidden" name="action" value="asset_save"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>">
                        <input name="name_ky" value="<?= h($r['name_ky']) ?>" placeholder="ky"><input name="name_ru" value="<?= h($r['name_ru']) ?>" placeholder="ru"><input name="name_en" value="<?= h($r['name_en']) ?>" placeholder="en">
                        <select name="category"><?php foreach ($cats as $c): ?><option <?= $r['category'] === $c ? 'selected' : '' ?>><?= $c ?></option><?php endforeach ?></select>
                        <button>Сохранить</button>
                    </form>
                </td>
                <td class="actions"><?= btn('asset_toggle', (int)$r['id'], $r['is_visible'] ? 'Скрыть' : 'Показать') ?><?= btn('asset_delete', (int)$r['id'], 'Удалить', [], true) ?></td>
            </tr>
            <?php endforeach ?>
        </table>
        <?php
    } elseif ($section === 'messages') {
        $rows = $pdo->query('SELECT * FROM messages ORDER BY is_done, created_at DESC LIMIT 500')->fetchAll();
        $subj = ['idea' => 'Предложение', 'bug' => 'Ошибка', 'question' => 'Вопрос', 'other' => 'Другое'];
        ?>
        <h1>Обращения</h1>
        <?php foreach ($rows as $r): ?>
            <div class="card msg <?= $r['is_done'] ? 'done' : '' ?>">
                <div class="msg-head"><b><?= h($subj[$r['subject']] ?? $r['subject']) ?></b> · <?= h($r['name']) ?> · <a href="mailto:<?= h($r['email']) ?>"><?= h($r['email']) ?></a> · <?= h($r['created_at']) ?> UTC</div>
                <p><?= nl2br(h($r['body'])) ?></p>
                <div class="actions"><?= btn('msg_done', (int)$r['id'], $r['is_done'] ? 'Вернуть в работу' : 'Обработано') ?><?= btn('msg_delete', (int)$r['id'], 'Удалить', [], true) ?></div>
            </div>
        <?php endforeach;
        if (!$rows) echo '<p class="muted">Обращений нет.</p>';
    } elseif ($section === 'accounts') {
        $q = trim((string)($_GET['q'] ?? ''));
        $st = $pdo->prepare('SELECT a.id, a.nickname, a.created_at, a.last_login_at, (SELECT COUNT(*) FROM projects p WHERE p.account_id = a.id) projects
            FROM accounts a WHERE a.nickname LIKE ? ORDER BY a.last_login_at DESC LIMIT 200');
        $st->execute(['%' . addcslashes($q, '%_\\') . '%']);
        $rows = $st->fetchAll();
        ?>
        <h1>Учётные записи облака</h1>
        <form method="get" class="inline"><input type="hidden" name="s" value="accounts"><input name="q" value="<?= h($q) ?>" placeholder="Прозвище"><button>Найти</button></form>
        <table>
            <tr><th>Прозвище</th><th>Проектов</th><th>Создана</th><th>Последний вход</th><th></th></tr>
            <?php foreach ($rows as $r): ?>
            <tr>
                <td><?= h($r['nickname']) ?></td><td><?= (int)$r['projects'] ?></td><td><?= h($r['created_at']) ?></td><td><?= h($r['last_login_at']) ?></td>
                <td class="actions"><?= btn('acc_reset', (int)$r['id'], 'Сбросить код', [], true) ?><?= btn('acc_delete', (int)$r['id'], 'Удалить', [], true) ?></td>
            </tr>
            <?php endforeach ?>
        </table>
        <?php
    } elseif ($section === 'stats') {
        $rows = $pdo->query('SELECT day, visits, saves FROM daily_stats ORDER BY day DESC LIMIT 90')->fetchAll();
        $max = max(1, ...array_map(static fn($r) => (int)$r['visits'], $rows ?: [['visits' => 1]]));
        ?>
        <h1>Статистика</h1>
        <p class="muted">Только обезличенные счётчики по дням: посещения редактора и сохранения в облако.</p>
        <table>
            <tr><th>День (UTC)</th><th>Посещения</th><th></th><th>Сохранения</th></tr>
            <?php foreach ($rows as $r): ?>
            <tr><td><?= h($r['day']) ?></td><td><?= (int)$r['visits'] ?></td><td><div class="bar" style="width: <?= round(200 * (int)$r['visits'] / $max) ?>px"></div></td><td><?= (int)$r['saves'] ?></td></tr>
            <?php endforeach ?>
        </table>
        <?php
    }
});

function btn(string $action, int $id, string $label, array $extra = [], bool $confirm = false): string
{
    $html = '<form method="post" class="btnform">' . csrf_field()
        . '<input type="hidden" name="action" value="' . h($action) . '"><input type="hidden" name="id" value="' . $id . '">';
    foreach ($extra as $k => $v) {
        $html .= '<input type="hidden" name="' . h($k) . '" value="' . h($v) . '">';
    }
    // Без JavaScript (CSP script-src 'none'): подтверждение — галочкой
    if ($confirm) {
        $html .= '<label class="confirm"><input type="checkbox" required title="Подтвердить"></label>';
    }
    return $html . '<button class="' . ($confirm ? 'danger' : '') . '">' . h($label) . '</button></form>';
}

function layout(string $title, callable $body, bool $nav = true): void
{
    global $section;
    ?><!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> · KidCode</title><link rel="stylesheet" href="/admin/admin.css"></head>
<body>
<?php if ($nav): ?>
<nav>
    <b>KidCode · админ</b>
    <?php foreach (['videos' => 'Видеоуроки', 'library' => 'Библиотека', 'messages' => 'Обращения', 'accounts' => 'Учётные записи', 'stats' => 'Статистика'] as $k => $v): ?>
        <a href="?s=<?= $k ?>" class="<?= $section === $k ? 'on' : '' ?>"><?= $v ?></a>
    <?php endforeach ?>
    <form method="post" class="logout"><?= csrf_field() ?><input type="hidden" name="action" value="logout"><button>Выйти</button></form>
</nav>
<?php endif ?>
<main><?php $body(); ?></main>
</body></html>
<?php
}
