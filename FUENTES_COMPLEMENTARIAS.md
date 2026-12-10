# Activación y validación de fuentes complementarias
## Claves (no se guardan en GitHub)
1. Registra cuentas en https://thedogapi.com/ y https://api-ninjas.com/.
2. En PowerShell, desde la carpeta PetMatch:
```powershell
$env:THE_DOG_API_KEY = Read-Host "Clave de The Dog API"
$env:API_NINJAS_KEY = Read-Host "Clave de API Ninjas"
python tools/serve.py
```
3. Abre http://127.0.0.1:8000/api/breed-sources/health. true indica clave configurada, no autenticación validada.
4. En Mi compañero ideal, usa Complementar datos de 5 razas. También puedes consultar una raza desde su ficha.
5. El indicador compara la cobertura ponderada del catálogo para tu perfil antes y después. Si un proveedor niega el acceso o agota cuota, se detiene el lote. Puedes reintentar.
## Condiciones de uso
API Ninjas: https://api-ninjas.com/pricing (Free: 3000 consultas/mes, 100/hora, demostración/evaluación, no almacenamiento). Las respuestas se usan sólo en memoria para la evaluación actual; no se escriben en archivos ni localStorage. El límite local no cuenta solicitudes de otras aplicaciones ni persiste al reiniciar. The Dog API: https://docs.thedogapi.com/docs/examples/breeds; el esquema avanzado depende del plan.
## Pruebas
```
node tests/engine.test.mjs
node tests/breed-sources.test.mjs
python -m unittest discover -s tests -p test_breed_sources.py
```
Las pruebas de JavaScript se ejecutaron en un entorno JS aislado con transporte simulado: 66 pruebas previas y 2331 comprobaciones sobre 700 perfiles sintéticos. Las pruebas Python se incluyen para ejecutar en el repositorio local; no se han ejecutado en el entorno aislado. No se ha autenticado ninguna API externa ni auditado las 283 razas reales. Los valores complementarios se usan sólo si son válidos y falta el dato primario; discrepancias se muestran sin reemplazar automáticamente el dato original. Las escalas y ponderaciones son decisiones del proyecto, no validación veterinaria.
