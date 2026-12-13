#!/bin/sh
set -eu

PORT="${PORT:-10000}"
case "$PORT" in
    ''|*[!0-9]*) echo 'PORT must be an integer' >&2; exit 1 ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
    echo 'PORT must be between 1 and 65535' >&2
    exit 1
fi
# This configuration is an operator setting, never a request parameter.
# Restrict it to an HTTPS origin without credentials, paths, or queries.
if ! printf '%s' "${BACKEND_ORIGIN:-}" | grep -Eq '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$'; then
    echo 'BACKEND_ORIGIN must be an HTTPS hostname origin' >&2
    exit 1
fi
RENDER_DNS_RESOLVERS="$(awk '$1 == "nameserver" { if (index($2, ":")) printf "[%s] ", $2; else printf "%s ", $2 }' /etc/resolv.conf)"
if [ -z "$RENDER_DNS_RESOLVERS" ]; then
    echo 'No DNS resolvers configured' >&2
    exit 1
fi
export PORT BACKEND_ORIGIN RENDER_DNS_RESOLVERS
envsubst '${PORT} ${BACKEND_ORIGIN} ${RENDER_DNS_RESOLVERS}' \
    < /etc/nginx/templates/render.conf.template \
    > /etc/nginx/conf.d/default.conf
nginx -t
exec nginx -g 'daemon off;'
