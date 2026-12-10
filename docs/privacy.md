# Política de privacidad y datos — CV Web

> Documento vivo. Última actualización: 2026-09-30 (T3.1 de `archive/plan.md`).
> La política pública de cara al visitante se redactará en T6.6.

## 1. Principios

1. El repositorio `rufae/CV-Web` es **público** y no debe contener datos personales
   innecesarios ni secretos (decisión D7 de `archive/plan.md`).
2. El asistente público **solo** podrá consultar información publicable del portfolio
   (política de allow-list de la Fase 3, T3.1). El vault privado de Obsidian nunca se
   expone ni se indexa completo.
3. Los secretos viven únicamente en:
   - `.env` local (fuera de git, `chmod 600` en servidor),
   - variables de entorno del servicio (systemd `EnvironmentFile`),
   - gestores de las plataformas externas mientras sigan activas.

## 2. Qué NO se versiona

| Dato | Ubicación |
|---|---|
| Contexto personal con fecha de nacimiento y contacto (`rafa_context.txt`) | `/home/rafael/PROYECTOS/CVWEB.private/` (fuera del repo) |
| Teléfono personal | Eliminado del código en T1.1; contacto solo por email/formulario |
| Claves `GOOGLE_API_KEY`, `PASSWORD_APPLICATION`, `EMAIL` | `.env` ignorado por git |
| Futuras bases de datos (`feedback.db`, outbox de contacto) | `DATA_PATH` del servidor, nunca en git |

## 3. Credenciales y terceros (estado tras T1.1, 2026-09-30)

- Los proyectos de **Render y Vercel se eliminaron**; sus URLs devuelven 404 y las
  variables de entorno que alojaban ya no existen en terceros.
- En Google AI Studio no quedaba ninguna API key activa.
- Contraseña de aplicación de Gmail: se generará una nueva al configurar el HP (T1.9);
  tras borrar Render no está almacenada en ningún tercero.
- El historial del monorepo se purgó con `git filter-repo` para eliminar
  `rafa_context.txt` (ambas rutas: `backend/` y raíz de la rama lateral del subtree) y se
  reemplazaron teléfono y fecha de nacimiento en todo el historial de texto.
- Los repositorios antiguos (`CVWeb-Back`, `CVWeb-Front`) deben borrarse o limpiarse al
  cerrar el despliegue (M1/T7.11) porque conservan el mismo historial.

## 4. Publicación del Segundo Cerebro (ADR-0001)

El chat público solo puede usar información que pase **dos puertas**: estar dentro
de `Public/` en el vault y llevar el frontmatter `cv_public: true`. Cualquier otra
ruta (deny-list incluida) queda fuera por diseño. Además hay redacción automática
de emails, teléfonos, DNI/NIE, IBAN y fechas de nacimiento, y limpieza de sintaxis
Obsidian (wikilinks a notas privadas degradados, embeds y `%%comentarios%%` fuera).

- Política completa: `docs/adr/0001-public-vault-allowlist.md`.
- Plantilla de nota pública: `docs/templates/public-note.md`.

## 5. Retención y tratamiento (T6.6)

- Mensajes de contacto: retención máxima de **12 meses**; finalidad exclusiva de
  responder; sin cesión a terceros. Base: consentimiento/interés legítimo RGPD.
- Aviso público en la web (`#privacy`, ES/EN): asistente de IA, feedback
  anónimo, sin cookies ni analítica con seguimiento.
- Analítica: **ninguna** (decisión T6.6); si algún día se añade, será
  autoalojada y sin cookies (Umami/Plausible) y se documentará aquí.
- Feedback del chat: **anónimo**. Se guarda solo timestamp, valoración
  (👍/👎), versión del prompt, números de fuentes, tier y si hubo rechazo; el
  comentario es opcional y voluntario. **No** se guardan la pregunta ni la IP.
  Se puede exportar con `scripts/export_feedback.py` para revisión manual.
- Conversaciones del chat: no se almacenan en servidor.
- Sin cookies de seguimiento; analítica autoalojada opcional (T6.6).

## 6. Verificación

- `gitleaks git .` limpio sobre todo el historial.
- `git log --all -- backend/rafa_context.txt` vacío tras la purga.
- `git grep` de teléfono/fecha de nacimiento sin resultados.
