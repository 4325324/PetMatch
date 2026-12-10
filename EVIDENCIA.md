# Evidencia y reglas de PetMatch
- Fuente de campos por raza: https://dogapi.dog/docs/api-v2 (BreedTraits, Breed).
- Orientación para elegir según hogar, familia y rutina: https://avma.org/resources/pet-owners/petcare/selecting-pet-dog y https://www.akc.org/expert-advice/dog-breeds/what-dog-is-right-for-me/.
- Escalas, pesos y umbrales de afinidad: decisiones de diseño del sistema experto, no probabilidades ni criterios veterinarios validados. Los valores de la raza se toman de la API; no se imputan rasgos desconocidos.
- El carrusel exige datos para todos los criterios activos. Las alternativas incompletas siguen accesibles en la lista, identificadas por su cobertura. El rango mínimo/máximo es un límite matemático al considerar cada criterio desconocido entre 0 y 1, no una predicción.
- La soledad y el clima producen orientación general, no puntuaciones por raza. El presupuesto sigue siendo posterior a elegir raza.
- Para auditar campos reales, ejecutar http://127.0.0.1:8000/tests/verify.html. La página informa por raza los campos pendientes. No sustituir datos faltantes por promedios. Complementar únicamente con fuentes identificadas por raza, unidad y rasgo; no equiparar escalas incompatibles.
- La auditoría comprueba presencia y validez formal, no exactitud de la fuente. Pendiente ejecutar el catálogo real y comprobar qué registros necesitan fuentes complementarias.
