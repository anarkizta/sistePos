# Respaldos y restauración

El sistema usa **mysqldump** (MySQL Server 8.0 instalado en el servidor) a través de dos scripts Node sin dependencias nuevas. Las credenciales reales viven solo en `.env`/`.env.local` y en las variables del servidor; los scripts nunca las imprimen.

## Respaldo manual

```powershell
cd C:\WebLocals\sistePos
npm run backup
```

- Ejecutar **antes de cada migración de Prisma** (`npx prisma migrate deploy`) y antes de cambios grandes de esquema o de datos.
- Salida: `backups/sistepos-AAAAAAAAMMDD-HHMMSS.sql` (carpeta `BACKUP_DIR`, por defecto `backups`).
- Variables opcionales: `MYSQLDUMP_PATH` (ruta de `mysqldump.exe`), `BACKUP_DIR`, `BACKUP_SECOND_DIR` (segunda copia, idealmente el disco externo), `BACKUP_KEEP` (cantidad a conservar, por defecto 14).

## Respaldo diario automático

En el servidor, crear una tarea del Programador de tareas de Windows que ejecute diariamente:

```text
Programa: C:\Windows\System32\cmd.exe
Argumentos: /c cd /d C:\WebLocals\sistePos && npm run backup
```

Debe ejecutarse con un usuario del servidor que pueda leer `.env.local` y escribir en `BACKUP_DIR`. Revisar periódicamente que la carpeta `backups` (y la segunda copia en el disco externo) tenga respaldos recientes: un respaldo nunca probado no cuenta.

## Segunda copia en disco externo

Definir en el entorno del servidor (o en `.env.local`):

```dotenv
BACKUP_SECOND_DIR=E:\RespaldosSistePOS
```

El script copia cada archivo generado a esa carpeta. El disco externo debe rotar: nunca dejar la única segunda copia conectada permanentemente junto al servidor.

## Restauración

La restauración **solo debe hacerla un administrador** y queda pendiente registrarla en la auditoría de la aplicación (hoy se registra operativamente en la bitácora del negocio: fecha, archivo y responsable).

```powershell
cd C:\WebLocals\sistePos
$env:RESTORE_CONFIRM = "sistepos"
npm run restore -- backups/sistepos-AAAAAAAAMMDD-HHMMSS.sql
```

- Sin `RESTORE_CONFIRM=sistepos` el script se niega a restaurar.
- Por defecto restaura sobre la base de `DATABASE_URL`. Para probar sin tocar la base real, crear primero una base vacía y apuntar `RESTORE_DATABASE_URL` a ella (con la misma conexión pero otra base), confirmar que las tablas y algunos conteos calcen, y luego eliminar esa base de prueba.
- `MYSQL_PATH` permite indicar la ruta de `mysql.exe` si no está en la del MySQL Server 8.0.

## Notas

- El archivo `.sql` contiene todos los datos del negocio: tratarlo como información sensible (mismo cuidado que la base).
- La rotación `BACKUP_KEEP` solo limpia la carpeta principal; la segunda copia en disco externo la rota quien administra ese disco.
