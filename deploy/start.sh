#!/bin/sh
# Link the bucket's vectors and saved complaints into the app, unpack the records, then serve.
set -e
DATA="${SAHAYAK_DATA:-/data}"
echo "data folder: $DATA"; ls -la "$DATA" "$DATA/clean" "$DATA/vectors" 2>&1 | head -20
if [ -d "$DATA" ]; then
  mkdir -p "$DATA/state" /app/data/clean
  for part in vectors state; do
    rm -rf "/app/data/$part"
    ln -s "$DATA/$part" "/app/data/$part"
  done
  if [ -f "$DATA/clean/farmer.jsonl.gz" ]; then
    gunzip -c "$DATA/clean/farmer.jsonl.gz" > /app/data/clean/farmer.jsonl
  fi
fi
exec uvicorn backend.api:app --host 0.0.0.0 --port "${PORT:-7860}"
