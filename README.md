# MIS E-COMMERCE — prototipo de referencia para pruebas

Sistema construido para el informe *Evaluación de la calidad y pruebas de software en las soluciones tecnológicas de MATT INNOVA SOLUTION* (UPSJB, Calidad y Pruebas de Software, 2026-II).

**Alcance.** Es un prototipo de referencia con los seis módulos del diagnóstico (catálogo, pedidos/pagos/entregas, clientes, WhatsApp, chatbot y reportes). No es el código de producción de MATT INNOVA SOLUTION: la pasarela de pago y el cliente de WhatsApp son simuladores, y los datos se guardan en memoria. Los resultados del informe corresponden a este prototipo.

## Requisitos
Node.js 20 o superior.

## Uso
```bash
npm install
npm start              # http://localhost:3000  (admin: admin@mattinnova.test / Admin12345)
npm test               # 89 pruebas (unitarias, integración, seguridad)
npm run coverage       # cobertura con umbral de 70 %
npm run lint           # ESLint (complejidad máxima 10)
npm run dup            # duplicación de código (jscpd)
npm run html           # validación del HTML (html-validate)
npm run load           # carga nominal y estrés (autocannon)
node tools/mutation.js # prueba de mutación ligera
node tools/ai/prioritize.js src/services/orders.js   # priorización de regresión
node tools/ai/autofix.js .                           # ciclo de autocorrección
npm run pipeline       # pipeline local de 8 etapas (equivale a .github/workflows/ci.yml)
```

## Estructura
- `src/`: API (Express), servicios por módulo y simuladores.
- `public/`: interfaz web mínima y responsive.
- `tests/unit`, `tests/integration`, `tests/nonfunctional`: baterías de pruebas (IDs CP-F y CP-N del informe).
- `tools/`: carga, mutación y utilidades de Calidad 4.0.
- `scripts/pipeline.sh` y `.github/workflows/ci.yml`: pipeline de CI/CD.
- `evidence/`: salidas reales de cada ejecución citadas en los anexos del informe.

## Pruebas no ejecutadas en el entorno de desarrollo
- Pruebas multinavegador y de usabilidad con usuarios (CP-N05 y CP-N06): requieren navegadores reales y participantes.
- OWASP ZAP y SonarQube: se reemplazaron por pruebas de seguridad en Jest y por ESLint/jscpd.
