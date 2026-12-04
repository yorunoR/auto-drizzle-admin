#!/usr/bin/env bash
set -euo pipefail

hermes_root=/ai/.hermes

if [ ! -x "$hermes_root/.local/bin/hermes" ]; then
	mkdir -p "$hermes_root"
	curl -fsSL https://hermes-agent.nousresearch.com/install.sh \
		| HOME="$hermes_root" HERMES_HOME="$hermes_root" bash -s -- --non-interactive --skip-browser --skip-computer-use
fi

HOME=/ai HERMES_HOME="$hermes_root" exec "$hermes_root/.local/bin/hermes"
