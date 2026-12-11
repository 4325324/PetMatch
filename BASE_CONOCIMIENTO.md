# Base de conocimiento persistente de PetMatch

## Fuentes

- Dog API v2: https://dogapi.dog/docs/api-v2. La API documenta licencia MIT; las imágenes conservan sus licencias individuales. El snapshot se descarga directamente del proveedor la primera vez que se inicia el servidor, verifica paginación e identidad y se guarda en data/knowledge.json. No se incluye un snapshot ficticio en el repositorio.
- Open Dog Registry: data/open-registry.json contiene 209 registros y 1,254 valores numéricos publicados (seis rasgos por registro), derivados del blob original 05448d588920be075686f984c9234c1ea62654b7. La licencia MIT se conserva en data/KNOWLEDGE_LICENSES.txt. Es fuente secundaria sin referencias primarias por campo; no equivale a validación veterinaria.
- API Ninjas y The Dog API se consultan en memoria como complemento. No se escriben sus respuestas en el snapshot. Lomitos, SerpApi y Open-Meteo sirven para adopciones, búsqueda, precios y clima, no para inventar rasgos de raza.

## Reglas de integración

Se conservan los valores principales. Se complementan únicamente ladridos, aseo, caída de pelo, babeo, juego y sociabilidad con desconocidos con coincidencias inequívocas del nombre o alias. No se convierten escalas de ejercicio a minutos ni adaptabilidad general a vivienda. La auditoría indica cobertura; no certifica exactitud clínica. Las razas que no cubren todos los criterios activos permanecen fuera de recomendaciones.

## Operación

`python tools/serve.py` crea el snapshot si no existe; los arranques siguientes lo reutilizan. Para actualizar deliberadamente, ejecutar `python tools/build_knowledge.py` y recargar PetMatch. Las fotos enlazadas y otras funciones que consultan proveedores siguen requiriendo internet. Si falla la descarga inicial, se mantiene la ruta de consulta directa y la caché anterior.

## Validación

Se verificaron los 209 registros secundarios y 842 comprobaciones de integración con datos reales de esa fuente y catálogos principales simulados, además de 66 pruebas del motor en un entorno JavaScript equivalente. El snapshot principal y la coincidencia real con las 283 razas no pudieron ejecutarse desde el entorno de edición. No se afirma haber certificado las 85 razas mencionadas por el usuario ni el total de razas recuperadas.
## Vivienda (R03, revisión)
El formulario requiere espacio interior cualitativo (reducido, moderado, amplio) y acceso exterior seguro (ninguno, pequeño, amplio, comunitario). La adaptación a departamentos publicada se usa como indicador cualitativo, no como requisito de superficie. Espacio reducido: peso 15, esencial, en casa o departamento. Espacio moderado: peso 10 sin exterior privado seguro o 5 con él; no esencial. Espacio amplio: peso 5 no esencial en departamento, sin criterio R03 en casa. Exterior comunitario no equivale a patio privado; el tamaño del patio no genera un bono adicional sin evidencia. Son decisiones heurísticas de PetMatch, no pesos clínicamente validados. No se alteran R01 (ejercicio 0–180 minutos), R22/R23 (clima) ni el filtro de talla. Los perfiles antiguos mantienen la regla anterior hasta completar las dos preguntas. Las imágenes referenciales son fotografías de Wikimedia Commons con créditos y licencias visibles; no representan medidas exactas.

Los planos comparativos de área libre usan la misma escala gráfica (24 unidades por metro) y el mismo símbolo de perro: ejemplos de 2 × 2 m, 3 × 3 m y 4 × 4 m. No son mediciones de las fotografías, límites de clasificación ni requisitos de bienestar por raza. La selección sigue siendo cualitativa y no modifica R03.
