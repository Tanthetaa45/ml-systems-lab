# Database

- **Engine:** PostgreSQL 17 (`docker compose up -d postgres`, host port `5433`).
- **Schema ownership:** Flyway migrations in `backend/src/main/resources/db/migration/`.
  Hibernate runs with `ddl-auto: validate`; it never creates or alters tables.
- **Design:** [`docs/architecture/database-schema.md`](../../docs/architecture/database-schema.md).

## Migration rules
1. Files are named `V<n>__<description>.sql` (two underscores), e.g. `V1__create_catalog_tables.sql`.
2. **Never edit a migration that has been applied anywhere.** Flyway stores a checksum; editing it
   breaks startup. Fix forward with a new `V<n+1>__...` file.
3. One logical change per migration. Seed data (paper catalog) gets its own migration.

## Useful commands
```bash
make db-shell                 # psql into the container
\dt                           # list tables
SELECT * FROM flyway_schema_history;
./infrastructure/scripts/reset-database.sh   # wipe and recreate (destructive)
```
