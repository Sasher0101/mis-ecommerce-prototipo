#!/usr/bin/env bash
# Pipeline local de 8 etapas con tres puertas de calidad (equivale a .github/workflows/ci.yml).
set -u
cd "$(dirname "$0")/.."
mkdir -p evidence
LOG=evidence/13_pipeline.txt
: > "$LOG"
TOTAL_START=$(date +%s.%N)

stage() { # numero nombre comando
  local n="$1" name="$2"; shift 2
  local s=$(date +%s.%N)
  if "$@" > "evidence/stage_$n.log" 2>&1; then r="APROBADA"; else r="FALLIDA"; fi
  local e=$(date +%s.%N)
  printf "Etapa %s | %-34s | %-8s | %6.1f s\n" "$n" "$name" "$r" "$(echo "$e - $s" | bc)" | tee -a "$LOG"
  [ "$r" = "APROBADA" ] || { echo "Pipeline detenido en la etapa $n" | tee -a "$LOG"; exit 1; }
}

stage 1 "Commit y build"                 bash -c "node -e \"require('./src/app')\" && npm ls --depth=0"
stage 2 "Análisis estático (puerta 1)"   bash -c "npx eslint src tools public && npx jscpd src --min-lines 5 --threshold 5 --silent"
stage 3 "Pruebas unitarias + cobertura"  npx jest tests/unit --runInBand --coverage --silent
stage 4 "Pruebas de integración (puerta 2)" npx jest tests/integration --runInBand --silent
stage 5 "Despliegue en entorno de pruebas"  bash -c "PORT=3200 node src/server.js & PID=\$!; sleep 2; curl -sf http://127.0.0.1:3200/api/salud; R=\$?; kill \$PID; exit \$R"
stage 6 "Pruebas E2E y de regresión"     npx jest tests/nonfunctional tests/integration --runInBand --silent
stage 7 "Rendimiento y seguridad (puerta 3)" bash -c "NOMINAL_SECONDS=10 STAGE_SECONDS=3 node tools/load-test.js && npm audit --omit=dev"
stage 8 "Reporte y lanzamiento"          bash -c "npx jest --runInBand --coverage --silent --coverageReporters=text-summary"

TOTAL_END=$(date +%s.%N)
printf "Tiempo total del pipeline: %.1f s\n" "$(echo "$TOTAL_END - $TOTAL_START" | bc)" | tee -a "$LOG"
rm -f evidence/stage_*.log
