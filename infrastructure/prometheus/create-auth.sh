#!/usr/bin/env bash
# SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
#
# SPDX-License-Identifier: CC0-1.0

# Writes Prometheus' basic auth files next to this script, for the deploy to ship as release files:
#   web.yml   the web config (--web.config.file) holding the TLS certificate paths and the bcrypt hash of PROMETHEUS_PASSWORD
#   password  the plain password, which Prometheus' self-scrape job sends to its own endpoint
# Prometheus only accepts bcrypt hashes; htpasswd comes from a container since the CI runner lacks it.
set -euo pipefail

: "${PROMETHEUS_PASSWORD:?PROMETHEUS_PASSWORD must be set}"
USERNAME=prometheus
DIR=$(dirname "$0")

HASH=$(printf '%s' "$PROMETHEUS_PASSWORD" \
  | docker run --rm -i docker.io/library/httpd:2.4-alpine htpasswd -niBC 10 "$USERNAME" \
  | cut -d: -f2-)

# The certificate is a self signed one that the deploy playbook keeps in the shared folder.
cat > "$DIR/web.yml" <<EOF
tls_server_config:
  cert_file: /etc/prometheus/tls/tls.crt
  key_file: /etc/prometheus/tls/tls.key
basic_auth_users:
  $USERNAME: '$HASH'
EOF

printf '%s' "$PROMETHEUS_PASSWORD" > "$DIR/password"
