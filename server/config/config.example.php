<?php
// Скопируйте в config.php и заполните. Папка config/ лежит вне корня сайта.
return [
    'db' => [
        'dsn'  => 'mysql:host=127.0.0.1;dbname=kidcode;charset=utf8mb4',
        'user' => 'kidcode',
        'pass' => 'CHANGE_ME',
    ],
    // Случайная строка ≥ 32 символов: соль для хэшей IP-адресов
    'secret' => 'CHANGE_ME_TO_A_LONG_RANDOM_STRING',
    // Куда приходят письма с обращениями
    'admin_email' => 'admin@example.org',
    'mail_from'   => 'noreply@example.org',
    // Папка для файлов библиотеки из админ-панели и её URL
    'uploads_dir' => __DIR__ . '/../public/uploads',
    'uploads_url' => '/uploads',
    // В разработке без HTTPS поставьте false
    'secure_cookies' => true,
];
