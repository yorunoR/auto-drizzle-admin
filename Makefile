# compose.yaml の user: "${HOST_UID}:${HOST_GID}" に現在のユーザーの UID/GID を渡す
export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)

.PHONY: up b oc ha stop down build

up:
	docker compose up

b:
	docker compose exec ai bash

oc:
	docker compose exec ai opencode

# Hermes Agent は初回だけ公式インストーラで /ai/.hermes に入れ、以後はそれを起動する。
# イメージには同梱しないので、初回はネットワークと数分かかる
ha:
	docker compose exec ai bash /ai/scripts/hermes.sh

stop:
	docker compose stop

down:
	docker compose down

build:
	docker compose build
