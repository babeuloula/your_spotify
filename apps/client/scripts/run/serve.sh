#!/bin/sh

# -s means that all 404's will be redirected to index.html, so that react can handle router
# build/ is the output of the package built at build-time

# Listen on all interfaces: dual-stack [::] when IPv6 is available (also
# accepts IPv4 connections), 0.0.0.0 otherwise (listening on [::] would fail)
# (test the content: files under /proc always report a size of 0)
if grep -q . /proc/net/if_inet6 2>/dev/null; then
  LISTEN="tcp://[::]:3000"
else
  LISTEN="tcp://0.0.0.0:3000"
fi

exec serve -c /app/apps/client/scripts/run/serve.json -s -l "$LISTEN" /app/apps/client/build/
