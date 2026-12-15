.PHONY: seed demo-reset gen-api dev migrate-prod setup-daniel

# Typisierter Web-Client aus apps/api/openapi.json. Stdlib, kein Node.
gen-api:
	python3 tools/gen_ts_client.py

# Postgres, Alembic, API :3000, Web :3001. Seedet nicht.
dev:
	bash scripts/dev.sh

# Alembic gegen DATABASE_URL. Kein Seed. `heads`, weil das Repo mehr als einen Head haben kann.
migrate-prod:
	@test -n "$$DATABASE_URL" || { echo "DATABASE_URL fehlt. Siehe docs/DEPLOY.md" >&2; exit 1; }
	bash tools/uv.sh run --directory packages/py/db alembic upgrade heads

# Demo-Katalog: Trainer Mara Keller, drei Event-Types, Wochenfenster, Beispielbuchungen. Idempotent.
# Bricht ab, wenn KALENDA_PRODUCTION wahr ist.
seed:
	bash tools/uv.sh run --directory apps/api python -m api.seed

# Daniels Host und vier Terminarten. Idempotent, kein Demo-Katalog, keine Beispielbuchungen.
setup-daniel:
	bash tools/uv.sh run --directory apps/api python -m api.setup_daniel

# Nacht-Reset, nur wenn DEMO_MODE=1. Ohne den Schalter löscht das Ziel nichts.
# Cron: 0 3 * * * cd /pfad/zu/kalenda && DEMO_MODE=1 make demo-reset
demo-reset:
	bash tools/uv.sh run --directory apps/api python -m api.seed --reset
