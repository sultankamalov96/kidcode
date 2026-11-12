-- Схема базы KidCode. MySQL 8 (MariaDB 10.5+ тоже подходит).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS accounts (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nickname      VARCHAR(20)  NOT NULL,
  pin_hash      VARCHAR(255) NOT NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME     NULL,
  UNIQUE KEY uq_nickname (nickname)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64)     NOT NULL PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  expires_at DATETIME     NOT NULL,
  KEY ix_account (account_id),
  CONSTRAINT fk_sessions_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS projects (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_id INT UNSIGNED NOT NULL,
  title      VARCHAR(60)  NOT NULL DEFAULT '',
  data       LONGTEXT     NOT NULL,
  thumbnail  MEDIUMTEXT   NULL,
  size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
  -- Ссылка «поделиться»: кто знает токен, может открыть копию проекта
  share_token CHAR(32)    NULL DEFAULT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_share_token (share_token),
  KEY ix_account (account_id),
  CONSTRAINT fk_projects_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS videos (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  youtube_id   VARCHAR(20)  NOT NULL,
  title_ky     VARCHAR(150) NOT NULL DEFAULT '',
  title_ru     VARCHAR(150) NOT NULL DEFAULT '',
  title_en     VARCHAR(150) NOT NULL DEFAULT '',
  topic        VARCHAR(20)  NOT NULL,
  lang         VARCHAR(5)   NOT NULL,
  duration_sec INT UNSIGNED NOT NULL DEFAULT 0,
  sort_order   INT          NOT NULL DEFAULT 0,
  is_visible   TINYINT(1)   NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assets (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind       ENUM('character','background','sound') NOT NULL,
  file_path  VARCHAR(255) NOT NULL,
  name_ky    VARCHAR(80)  NOT NULL DEFAULT '',
  name_ru    VARCHAR(80)  NOT NULL DEFAULT '',
  name_en    VARCHAR(80)  NOT NULL DEFAULT '',
  category   VARCHAR(30)  NOT NULL DEFAULT 'things',
  is_visible TINYINT(1)   NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS messages (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)   NOT NULL,
  email      VARCHAR(120)  NOT NULL,
  subject    VARCHAR(20)   NOT NULL,
  body       TEXT          NOT NULL,
  created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_done    TINYINT(1)    NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admins (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  login         VARCHAR(40)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ip хранится как HMAC-хэш адреса: блокировка работает, а сами адреса в базе не лежат
CREATE TABLE IF NOT EXISTS login_attempts (
  nickname     VARCHAR(20) NOT NULL,
  ip           CHAR(64)    NOT NULL,
  attempted_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_nick_ip (nickname, ip, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Служебные таблицы сверх ТЗ: лимиты запросов и обезличенная статистика по дням
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket     VARCHAR(20) NOT NULL,
  ip         CHAR(64)    NOT NULL,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_bucket (bucket, ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS daily_stats (
  day    DATE         NOT NULL PRIMARY KEY,
  visits INT UNSIGNED NOT NULL DEFAULT 0,
  saves  INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
