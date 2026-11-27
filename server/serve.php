<?php
// Запуск всего сайта одной командой, как на хостинге: собранный редактор + API + админка.
//   cd client && npm run build && cd ..
//   php -S 0.0.0.0:8080 -t client/dist server/serve.php
// Для настоящего сайта используйте Apache и server/public/.htaccess (см. README).
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$public = __DIR__ . '/public';

if ($path === '/api' || strpos($path, '/api/') === 0) {
    require $public . '/api/index.php';
    return true;
}
if ($path === '/admin/admin.css') {
    header('Content-Type: text/css; charset=utf-8');
    readfile($public . '/admin/admin.css');
    return true;
}
if ($path === '/admin' || strpos($path, '/admin/') === 0) {
    require $public . '/admin/index.php';
    return true;
}
if (strpos($path, '/uploads/') === 0) {
    $file = realpath($public . $path);
    if ($file && strpos($file, realpath($public . '/uploads')) === 0 && is_file($file) && !preg_match('/\.php/i', $file)) {
        $types = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'svg' => 'image/svg+xml', 'mp3' => 'audio/mpeg'];
        header('Content-Type: ' . ($types[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
        header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
        readfile($file);
        return true;
    }
    http_response_code(404);
    return true;
}
// Файлы сборки отдаёт встроенный сервер PHP
if ($path !== '/' && is_file($_SERVER['DOCUMENT_ROOT'] . $path)) {
    if (substr($path, -12) === '.webmanifest') {
        header('Content-Type: application/manifest+json');
        readfile($_SERVER['DOCUMENT_ROOT'] . $path);
        return true;
    }
    return false;
}
// /help, /privacy и остальные адреса редактора — index.html
header('Content-Type: text/html; charset=utf-8');
readfile($_SERVER['DOCUMENT_ROOT'] . '/index.html');
return true;
