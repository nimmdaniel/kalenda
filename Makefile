.PHONY: seed

# Demo-Katalog: Trainer Mara Keller, drei Event-Types, Wochenfenster. Idempotent.
seed:
	bash tools/uv.sh run --directory apps/api python -m api.seed
