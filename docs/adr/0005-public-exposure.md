# ADR-0005 — Exposición a Internet

- **Estado:** **aceptado — Opción A (Cloudflare Tunnel)**.
  - **CGNAT confirmado** (2026-12-10): el operador iVivo asigna IP WAN
    `100.64.19.201` (rango CGNAT `100.64.0.0/10`) ≠ IP pública `5.252.11.140`.
    Hay doble NAT → **el reenvío de puertos directo (Opción B) no sirve**.
  - Por tanto: **Cloudflare Tunnel** (`cloudflared`) en el Dell, sin abrir
    puertos, con TLS en el borde y la IP doméstica oculta.
- **Contexto:** R8. El servicio vive en el nodo **Dell** (`nodo-dell-1`,
  192.168.1.121). *(El texto original citaba el HP; el despliegue real es el Dell.)*

## Opciones

| Opción | Ventajas | Inconvenientes |
|---|---|---|
| Caddy + dominio + redirección de puertos | Control total, HTTPS automático | Expone la IP doméstica; inviable con CGNAT (habitual en operadores españoles); requiere DDNS |
| Cloudflare Tunnel | Sin puertos abiertos, oculta la IP, WAF/DDoS básico | Dependencia de terceros; TLS termina en su borde; vigilar buffering de SSE |
| Tailscale Funnel | Muy simple | Dominio `*.ts.net`, límites de ancho de banda y sin dominio propio |
| VPS pequeño como proxy + túnel (Tailscale/WireGuard) al HP | Mejor aislamiento; IP pública desacoplada de casa | Coste mensual y un nodo más |

## Recomendación provisional

1. Si el operador **no** usa CGNAT: **Caddy + dominio** con redirección de
   puertos 80/443 (la opción ya preparada en `deploy/Caddyfile`).
2. Si usa CGNAT: **Cloudflare Tunnel** con Caddy delante solo en localhost
   (mantener `flush_interval -1` y SSE sin buffering) o **VPS proxy + Tailscale**.

## Requisitos comunes

- Ollama y la torre/Dell **solo** por Tailscale; ningún puerto de inferencia
  expuesto (verificación externa en T7.5).
- HSTS, CSP y cabeceras ya aplicadas por Caddy y por la app.
- SSE verificado sin buffering desde red móvil externa.
