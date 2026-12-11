# PetMatch Expert

Sistema experto académico de recomendación de razas caninas según el estilo de vida del futuro dueño. Interfaz en español. Las fichas muestran un resumen localizado basado en atributos del catálogo o una traducción disponible; la descripción original permanece en una sección opcional. Los nombres oficiales de razas y créditos conservan su forma original.

## Ejecutar
No abrir index.html mediante file://: los módulos ES requieren HTTP. Desde la carpeta clonada, ejecutar:
```sh
python -m http.server 8000
```
Abrir http://localhost:8000. Alternativamente, en GitHub: Settings → Pages → Deploy from a branch → main / (root) → Save. No se necesita clave de API, npm, backend ni entrenamiento.

## Cinco paneles
1. Perfil con nueve criterios.
2. Recomendaciones ordenadas por dictamen, afinidad y cobertura.
3. Universo canino con búsqueda, filtro, fichas y créditos fotográficos.
4. Comparación de hasta tres razas mediante barras y puntuación.
5. Tu afinidad en detalle: explicaciones naturales y simulador de ejercicio; las reglas permanecen en el código.

## Datos
[Dog API v2](https://dogapi.dog/docs/api-v2), endpoint https://dogapi.dog/api/v2/breeds. Se consultan páginas de 100 registros, se deduplican por ID y se normalizan los atributos. Se almacena una copia local con fecha después de una descarga completa; si falla sin caché, no se inventan razas. Las imágenes dependen de la red; se muestran atribuciones y licencias que proporciona la API. Los créditos de las fuentes originales se mantienen. No se envía el cuestionario a la API; el perfil se guarda localmente en el navegador.

## Conocimiento y razonamiento
R01–R09 evalúan ejercicio, actividad, vivienda, entrenamiento, niños, otros perros, tamaño, ladridos y aseo. R10 detecta necesidades importantes sin cubrir, R11 evalúa suficiencia de datos, R12 emite un dictamen mediante hechos derivados. Los pesos son decisiones de diseño heurísticas, no una escala clínica validada. Afinidad = 100 × suma ponderada de coincidencias conocidas / suma de pesos conocidos. Cobertura = pesos conocidos / aplicables. La recomendación firme requiere al menos 80% de cobertura, datos críticos presentes y necesidades críticas cubiertas; el ejercicio requerido debe cubrirse completamente. Vivienda (departamento), entrenamiento (principiante), convivencia con niños y otros perros se consideran críticos cuando corresponden, con umbral de 4/5. Una coincidencia baja en otra preferencia también impide el dictamen Compatible. Estos límites son heurísticos y conservadores, no una evaluación conductual profesional. Tamaño por máximo de peso disponible: <10 kg pequeño, 10–25 mediano, >25 grande (convención del proyecto). El indicador de entrenamiento no garantiza facilidad general de cuidado. Las reglas de convivencia son tendencias y no sustituyen una valoración individual. Una casa no garantiza ejercicio ni espacio adecuado. No se infieren rasgos faltantes.

## Pruebas
```sh
node tests/engine.test.mjs
node tests/api.test.mjs
node tests/es.test.mjs
```
36 casos del motor y 13 comprobaciones de carga simulada con fixtures sintéticos. No son pruebas con perros reales ni una certificación veterinaria. Verificar también con navegador: estado de conexión, número de razas, créditos, cambio de perfil, filtros, selección de tres razas, simulador y recarga con caché. La llamada en vivo desde el entorno de desarrollo no pudo completarse por resolución DNS; el usuario reportó recibir JSON desde su navegador. Queda pendiente prueba completa en navegador y publicación en GitHub Pages.

### Verificación con datos reales
Con el servidor Python activo, abrir http://localhost:8000/tests/verify.html y pulsar Ejecutar verificación real. Muestra cantidad descargada, cobertura de ocho atributos y resultados de cinco perfiles. Esta pantalla no aparece en la navegación pública. Comprueba coherencia informática, no exactitud veterinaria.

## Referencias
- Dog API: https://dogapi.dog/docs/api-v2
- Fuentes específicas y licencias suministradas por cada raza.
- AKC, catálogo de razas: https://www.akc.org/dog-breeds/

Proyecto educativo. Las recomendaciones orientan, no garantizan conducta ni aptitud; valorar al animal individual y consultar a profesionales antes de adoptar.

## Presupuesto y fuentes de productos
El perfil incluye una evaluación económica independiente de la afinidad canina. La ración y gastos se capturan explícitamente; no se inventan necesidades nutricionales ni precios. El catálogo arranca vacío y la calculadora funciona con precios manuales.

### SerpApi (opcional, requiere clave)
Crear una cuenta en https://serpapi.com/ y configurar la clave solo en la terminal local:
```powershell
$env:SERPAPI_KEY = "TU_CLAVE"
python tools/update_prices.py --query "croquetas perro adulto 15 kg México" --query "croquetas perro adulto 8 kg México"
```
Se genera data/prices.json, sin claves. Recargar PetMatch. Confirmar la moneda, peso y presentación de cada oferta; no incluye envío salvo que el usuario lo contemple. Los precios tienen fecha de consulta, no garantía de stock. No ejecutar la consulta automáticamente en cada visita. La integración no ha sido validada en vivo con una clave.

### Open Pet Food Facts (opcional)
```powershell
python tools/update_prices.py --barcode CODIGO_NUMERICO
```
Consulta metadatos colaborativos de productos; no proporciona precios ni raciones. La integración no ha sido verificada en vivo. PROFECO se puede evaluar como fuente adicional de datos descargables si se confirma cobertura de alimentos caninos; Mercado Libre queda pendiente de credenciales y permisos de búsqueda. No se incluyen conectores no comprobados.

### Consulta desde PetMatch (opcional)
Para búsquedas nuevas desde la interfaz, detén el servidor estático y ejecuta en PowerShell:
```powershell
$env:SERPAPI_KEY = "TU_CLAVE"
python tools/serve.py
```
Abrir http://localhost:8000, elegir raza y etapa en Costos y cuidados, seleccionar comercio opcional y pulsar Consultar ofertas en México. Una consulta consume cuota; no se realiza automáticamente. El servidor se limita al equipo local, sin CORS público. Los precios provienen de Google Shopping México, no del inventario de supermercados. Las búsquedas de tiendas abren Google Maps mediante enlaces públicos, sin afirmar stock. La modalidad estática sigue disponible sin clave. No se ha probado la conexión con una clave real.

### Facebook / Apify (opcional)
Configura el token localmente en PowerShell: `$env:APIFY_TOKEN = "TU_TOKEN"` antes de ejecutar `python tools/serve.py`. La clave nunca se envía al navegador. Se usa el Actor automation_craft/facebook-search-scraper del catálogo de Apify, búsqueda pública por palabras clave de los últimos 90 días, ordenada de más reciente a más antigua, hasta 40 resultados y un límite solicitado de $0.30 USD por ejecución, con caché local en memoria de 10 minutos. No se busca automáticamente al abrir la ficha. Los resultados son candidatos: la raza, modalidad y ubicación se evalúan con el filtro existente y se debe confirmar disponibilidad en la publicación. No se consultan grupos privados ni se garantiza cobertura completa. La consulta de Facebook funciona independientemente de SerpApi. Verifica la cuota en Apify y las ejecuciones en su consola. Pruebas locales: `python -m unittest discover -s tests -p test_social_sources.py`.

### Vigencia e imágenes de publicaciones
Los anuncios individuales con fecha conocida deben tener como máximo 90 días; los anuncios sin fecha se descartan, excepto fichas del catálogo consultado de Lomitos (fecha no informada). Las páginas permanentes de criaderos y directorios se separan como contactos sin inventario confirmado. Las imágenes originales se usan cuando existen y, en su ausencia, se muestra la imagen de raza del catálogo con la atribución y la etiqueta de referencia. Facebook puede limitar búsquedas sin iniciar sesión; el indicador muestra cobertura y enlaces faltantes, sin garantizar resultados. Google/SerpApi aplica un filtro temporal a Facebook y clasificados, además de la comprobación local de fecha.

### Búsqueda regional
Perros: países latinoamericanos, por estado/provincia o país completo. Alimentos: México, Argentina, Brasil, Chile y Colombia, mercados latinoamericanos admitidos por Google Shopping; moneda local según mercado y sin mezclar referencias entre mercados. Lomitos se consulta solo en México. Las fotos faltantes se señalan sin repetir una fotografía de raza como si fuera del anuncio. Las referencias sin fecha se separan para revisión manual y no se cuentan como anuncios recientes. Facebook muestra su límite de consulta y los resultados filtrados.

### Consejos prácticos y ubicación de alimentos
El plan de cuidados aplica reglas sobre etapa de vida, ejercicio, energía, aseo, muda, educación y convivencia cuando el dato está presente. Añade orientaciones de conformación reconocida (braquicéfalos y talla gigante), con fuentes WSAVA, VCA y AKC enlazadas en cada consejo pertinente. No supone datos ausentes ni prescribe dosis o tratamientos. La búsqueda de sucursales usa exclusivamente el país y estado/provincia/región seleccionados, sin ciudad; Google Maps determina los resultados reales.

### Alcance continental actualizado
Búsqueda de perros: 35 países soberanos de América (Norteamérica, Centroamérica, Sudamérica y Caribe). Alimentos: siete mercados con pestaña Shopping disponible, México, Estados Unidos, Canadá, Argentina, Brasil, Chile y Colombia; monedas nacionales. Los demás países pueden tener fichas de Merchant Center, pero no se garantiza búsqueda en Shopping. Sin campo de ciudad en las dos funciones. No se garantiza disponibilidad de anuncios ni cobertura de proveedores en todos los países.
