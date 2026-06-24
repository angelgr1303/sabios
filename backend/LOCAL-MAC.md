# Arrancar el backend en local SIN Docker (Mac / Apple Silicon)

El flujo "oficial" (`make docker-up`) levanta **solo MySQL** en un contenedor
(`docker/docker-compose.yml`: `mysql:8.0`, mapea `3357:3306`, db `sabios`,
usuario `sabios`). El backend nunca corre en Docker en local — siempre es
`./gradlew bootRun`.

En un Mac sin Docker, basta con sustituir ese contenedor por un **MySQL nativo
de Homebrew** escuchando en el mismo puerto **3357**. El resto es idéntico.

> Esto **no afecta a producción**. Prod corre Docker en el servidor Hetzner
> (`ops/deploy/deploy.sh` + `ops/docker-compose.prod.yml`); desde tu máquina
> solo haces `git push` a `main` y GitHub Actions despliega.

## 1. Instalar y configurar MySQL (una vez)

```bash
brew install mysql

# Hacer que MySQL escuche en 3357 (lo que espera DATABASE_URL del .env)
cat > "$(brew --prefix)/etc/my.cnf" <<'EOF'
[mysqld]
port=3357
[client]
port=3357
EOF

brew services start mysql          # arranca ahora y en cada login
```

## 2. Crear la base de datos y el usuario (una vez)

Usa las credenciales del `.env` de la raíz del repo (`MYSQL_USER`,
`MYSQL_PASSWORD`). En el PC original eran `sabios` / `sabios`.

```bash
# Desde la raíz del repo, leyendo el .env sin exponerlo:
PW=$(grep -E '^MYSQL_PASSWORD=' .env | sed -E "s/^MYSQL_PASSWORD=//; s/^['\"]//; s/['\"]$//")
USER=$(grep -E '^MYSQL_USER=' .env | sed -E "s/^MYSQL_USER=//; s/^['\"]//; s/['\"]$//")

mysql --socket=/tmp/mysql.sock -u root <<SQL
CREATE DATABASE IF NOT EXISTS sabios CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${USER}'@'localhost'   IDENTIFIED BY '${PW}';
CREATE USER IF NOT EXISTS '${USER}'@'127.0.0.1'   IDENTIFIED BY '${PW}';
GRANT ALL PRIVILEGES ON sabios.* TO '${USER}'@'localhost', '${USER}'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
```

No hace falta crear el esquema a mano: `app.hibernate.hbm2ddl=update` hace que
Hibernate cree/actualice las tablas (incluidas las de entidades nuevas) en cada
arranque.

## 3. Java 21

El backend necesita **Java 21** (no el Java del sistema, que puede ser más
nuevo y romper Gradle 8.7):

```bash
brew install openjdk@21
# openjdk@21 es keg-only; persistir en ~/.zprofile:
echo 'export JAVA_HOME="'"$(brew --prefix)"'/opt/openjdk@21"' >> ~/.zprofile
echo 'export PATH="$JAVA_HOME/bin:$PATH"'                     >> ~/.zprofile
```

## 4. Arrancar

```bash
cd backend
set -a && source ../.env && set +a    # Gradle no carga .env solo
./gradlew bootRun                      # API en http://localhost:8185
```

## Comprobaciones rápidas

```bash
mysqladmin --socket=/tmp/mysql.sock -u root ping        # -> mysqld is alive
mysql --socket=/tmp/mysql.sock -u root \
  -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='sabios';"

# Resetear la BD de cero (Hibernate la repuebla al siguiente bootRun):
mysql --socket=/tmp/mysql.sock -u root \
  -e "DROP DATABASE sabios; CREATE DATABASE sabios CHARACTER SET utf8mb4;"
```

## Volver a Docker (opcional)

Si instalas Docker Desktop, el flujo original sigue intacto: `make docker-up`.
Para evitar conflicto de puerto, detén antes el MySQL nativo:
`brew services stop mysql`.
