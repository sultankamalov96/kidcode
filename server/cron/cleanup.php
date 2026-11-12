<?php
declare(strict_types=1);
// Раз в сутки: php cron/cleanup.php
if (PHP_SAPI !== 'cli') { exit(1); }
require __DIR__ . '/../src/bootstrap.php';
$pdo = db();
// Учётные записи без входов больше 24 месяцев удаляются вместе с проектами (ON DELETE CASCADE)
$n = $pdo->exec("DELETE FROM accounts WHERE COALESCE(last_login_at, created_at) < UTC_TIMESTAMP() - INTERVAL 24 MONTH");
$pdo->exec('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()');
$pdo->exec('DELETE FROM login_attempts WHERE attempted_at < UTC_TIMESTAMP() - INTERVAL 1 DAY');
$pdo->exec('DELETE FROM rate_limits WHERE created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY');
echo date('c') . " cleanup: removed $n inactive accounts\n";
