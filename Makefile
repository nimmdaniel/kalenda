.PHONY: seed demo-reset gen-api

# Typisierter Web-Client aus apps/api/openapi.json. Stdlib, kein Node.
gen-api:
	python3 tools/gen_ts_client.py

# Demo-Katalog: Trainer Mara Keller, drei Event-Types, Wochenfenster, Beispielbuchungen. Idempotent.
seed:
	bash tools/uv.sh run --directory apps/api python -m api.seed

# Nacht-Reset, nur wenn DEMO_MODE=1. Ohne den Schalter löscht das Ziel nichts.
# Cron: 0 3 * * * cd /pfad/zu/kalenda && DEMO_MODE=1 make demo-reset
demo-reset:
	bash tools/uv.sh run --directory apps/api python -m api.seed --reset
