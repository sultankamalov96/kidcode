#!/bin/sh
# Резервная копия базы раз в сутки, хранение 14 дней.
# crontab: 30 3 * * * /path/to/server/cron/backup.sh
# Доступ к БД — через ~/.my.cnf ([mysqldump] user=... password=...), не в этом файле.
set -eu
DB="${KIDCODE_DB:-kidcode}"
DIR="${KIDCODE_BACKUP_DIR:-/var/backups/kidcode}"
mkdir -p "$DIR"
mysqldump --single-transaction --routines "$DB" | gzip > "$DIR/$DB-$(date +%F).sql.gz"
find "$DIR" -name "$DB-*.sql.gz" -mtime +14 -delete
