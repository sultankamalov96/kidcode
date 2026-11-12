-- Ссылки «поделиться» для QR-кода учителя. Применить к существующей базе один раз.
ALTER TABLE projects ADD COLUMN share_token CHAR(32) NULL DEFAULT NULL;
ALTER TABLE projects ADD UNIQUE KEY uq_share_token (share_token);
