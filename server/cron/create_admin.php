<?php
declare(strict_types=1);
// Создать или обновить администратора: php cron/create_admin.php login
// Пароль спрашивается в терминале и не попадает в историю команд.
if (PHP_SAPI !== 'cli') { exit(1); }
require __DIR__ . '/../src/bootstrap.php';
$login = $argv[1] ?? '';
if (!preg_match('/^[A-Za-z0-9_.-]{3,40}$/', $login)) { fwrite(STDERR, "Usage: php create_admin.php <login>\n"); exit(1); }
fwrite(STDOUT, 'Пароль (не меньше 12 символов): ');
system('stty -echo');
$pass = trim((string)fgets(STDIN));
system('stty echo');
fwrite(STDOUT, "\n");
if (strlen($pass) < 12) { fwrite(STDERR, "Пароль слишком короткий\n"); exit(1); }
db()->prepare('INSERT INTO admins (login, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)')
    ->execute([$login, password_hash($pass, PASSWORD_DEFAULT)]);
echo "Готово: $login\n";
