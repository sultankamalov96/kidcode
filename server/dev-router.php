<?php
// Роутер для локальной разработки: php -S localhost:8080 -t public dev-router.php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (strpos($path, '/api/') === 0 || $path === '/api') {
    require __DIR__ . '/public/api/index.php';
    return true;
}
if (strpos($path, '/admin') === 0 && !preg_match('/\.css$/', $path)) {
    require __DIR__ . '/public/admin/index.php';
    return true;
}
return false;
