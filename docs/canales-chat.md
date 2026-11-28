# 4 · Canales de chat: entrenar al aprendiz desde Telegram y WhatsApp

*Investigación del 28 nov 2026. Precios en USD. Verificar cifras antes de comprometerse con un colegio.*

## 1. Telegram (lo más rápido para la demo)

**BotFather:** en Telegram, abrir @BotFather, enviar `/newbot`, elegir un nombre y un username que termine en `bot`, y copiar el token. Con `/setdescription` y `/setuserpic` se completa el perfil. Es gratis y no pide verificación.

**Deep link para el QR:** `https://t.me/<bot>?start=<payload>`. El payload acepta solo `A-Z a-z 0-9 _ -` y tiene **un máximo de 64 caracteres** ([docs](https://core.telegram.org/bots/features)). El bot recibe `/start <payload>`. Hay que poner un código corto y opaco (p. ej. `ar_k7Qx9...`) que n8n busque en Supabase para obtener aprendiz, estudiante y tema. No conviene meter IDs en claro. Además, un bot no puede escribir primero: el estudiante tiene que tocar "Iniciar".

**Notas de voz:** llegan como `message.voice` con un `file_id`, en OGG/Opus. Se descargan con `getFile` y `https://api.telegram.org/file/bot<token>/<file_path>` (los bots pueden descargar hasta 20 MB). Gemini acepta `audio/ogg` y `audio/opus` en línea hasta 20 MB por petición ([docs Gemini](https://aistudio.google.com/docs/audio)), así que se puede transcribir y responder sin convertir el audio.

**n8n Telegram Trigger:** registra un webhook, y Telegram exige una URL **HTTPS pública** con certificado válido. Con localhost da el error "An HTTPS URL must be provided" ([foro n8n](https://community.n8n.io/t/bad-request-bad-webhook-an-https-url-must-be-provided/117901)). Hay que definir `WEBHOOK_URL=https://<tunel>/` y reiniciar n8n.
- **Alternativa sin túnel:** un Schedule Trigger cada 2–3 s con un HTTP Request a `getUpdates?offset=<último+1>` (polling de la Bot API). Solo funciona si no hay ningún webhook registrado.

**Exponer el n8n local:**
- `cloudflared tunnel --url http://localhost:5678` da una URL `*.trycloudflare.com` gratis y sin cuenta. Límites: sin garantía de uptime, 200 peticiones simultáneas y no admite SSE. La URL cambia en cada arranque, así que hay que reconfigurar `WEBHOOK_URL` ([Cloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)).
- `n8n --tunnel` **ya no existe**: n8n lo retiró en la versión 2 ([blog n8n](https://blog.n8n.io/n8n-tunnel-service-discontinued)).
- Para el piloto conviene un túnel con nombre de Cloudflare sobre un dominio propio (gratis) o n8n en un VPS.

## 2. WhatsApp: opciones

| Opción | Arranque | Límites / riesgo | Costo 2026 | n8n |
|---|---|---|---|---|
| **Meta Cloud API directa** | App en developers.facebook.com con un número de prueba, en minutos | Modo desarrollo: **solo 5 destinatarios verificados**; a otros da el error 131030 ([Meta](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/)). La verificación del negocio tarda de 1 a 14 días hábiles. Sin verificar, el límite es de 250 contactos/día | Por mensaje desde jul-2025. Resto de LatAm (incluye Ecuador): marketing $0.0851, utility y authentication $0.013, **service $0.0113 desde el 1-oct-2026, con 1.000 service gratis al mes por número** ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), [SleekFlow](https://help.sleekflow.io/en_US/whatsapp/pricing)) | Nodo nativo WhatsApp Business Cloud + Trigger (OAuth2, HTTPS público, suscribir la app a la WABA) ([docs](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.whatsapptrigger/)) |
| **Twilio Sandbox** | Unos 10 min. Número compartido; cada usuario envía `join <palabra>` (por QR) | La unión caduca a las **72 h**; sin plantillas propias; marca Twilio ([Twilio](https://www.twilio.com/docs/whatsapp/sandbox)) | Sandbox gratis con crédito de prueba. En producción, unos $0.005/msg + Meta | Nodo Twilio para enviar; webhook para recibir |
| **360dialog** | BSP oficial, embedded signup | Requiere la verificación de Meta | €49–99 por número al mes + Meta sin recargo ([360dialog](https://360dialog.com/pricing)) | HTTP/webhook |
| **Gupshup** | BSP oficial, self-serve | Ídem | $0.001/msg + Meta ([zoko](https://www.zoko.io/post/whatsapp-api-gupshup-pricing-features)) | HTTP/webhook |
| **WATI** | Plataforma no-code sobre la API oficial | Ídem; sin plan gratis | Desde unos $59–69 al mes + Meta (~20 % de recargo, según terceros) ([Capterra](https://www.capterra.com/p/204314/WATI/pricing/)) | Webhooks/API |
| **Whapi.cloud** | Escanear un QR con un número normal, en minutos | **No oficial** (WhatsApp Web) | Sandbox gratis; unos $29 al mes ([whapi](https://whapi.cloud/price)) | HTTP/webhook |
| **Green-API** | Igual, por QR | No oficial; el plan gratis permite solo 3 chats | Developer gratis; unos $12 al mes por número ([docs](https://green-api.com/en/docs/about-tariffs)) | HTTP/webhook |
| **Evolution API / WAHA / Baileys** | Autoalojado en Docker, por QR | No oficial: **viola los ToS** y puede acabar en ban del número; nada recomendable con menores | Gratis (WAHA Plus es de pago) | Nodos comunitarios `@devlikeapro/n8n-nodes-waha` y `n8n-nodes-evolution-api` (revisar la cadena de suministro) |

**Política de IA de Meta:** desde el 15-ene-2026 (para cuentas nuevas desde el 15-oct-2025) los términos de la Business API prohíben a los proveedores de LLM y **asistentes de IA de propósito general** cuando la IA es la funcionalidad principal ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/), [respond.io](https://respond.io/blog/whatsapp-general-purpose-chatbots-ban)). Se permite la IA acotada a una función de negocio. Un aprendiz socrático limitado al tema de clase que asignó el docente, que rechaza preguntas fuera de tema, **probablemente encaja**, porque no es un asistente abierto. Pero no está escrito explícitamente para educación y la línea depende de la "función principal". Hay que documentar ese alcance y confirmarlo con el BSP antes del piloto.

## 3. Deep link wa.me para el QR

Formato: `https://wa.me/593XXXXXXXXX?text=<texto-urlencoded>`, con el número completo sin `+`, sin ceros iniciales y sin guiones ([FAQ WhatsApp](https://faq.whatsapp.com/5913398998672934)).

**Sí puede llevar el código:** `?text=Hola%20Arena%20%23AR-K7QX9`. El texto solo se prellena y el estudiante tiene que pulsar enviar. Además puede editarlo, así que n8n debe extraer el código con una regex y validarlo. Para Twilio Sandbox el texto sería `join <palabra>`, y el código iría en un segundo mensaje.

## 4. Recomendación

**Demo de hoy: Telegram.**
- **Setup:** BotFather (5 min) + `cloudflared` quick tunnel con `WEBHOOK_URL`, o polling de `getUpdates` si el túnel falla.
- **Flujo en n8n:** QR con `t.me/<bot>?start=<código>` → Telegram Trigger → Switch texto/voz → Gemini (con el OGG en línea) → respuesta.
- **WhatsApp en paralelo, si sobra tiempo:** el número de prueba de Meta con los 5 teléfonos del equipo y del jurado registrados, o el Twilio Sandbox. No hace falta verificar el negocio.

**Piloto con colegios: WhatsApp oficial a través de un BSP.** Puede ser 360dialog o Meta directo, con el negocio verificado y el alcance del bot documentado.
- **Costo estimado:** casi todo son mensajes *service*, y entran en los 1.000 gratis al mes por número. Por encima, unos $0.0113 por mensaje.
- **Telegram como canal secundario.**
- **Nunca APIs no oficiales con menores.**

**Menores y datos:**
- **Edad mínima de WhatsApp:** 13 años fuera de Europa ([ToS](https://www.whatsapp.com/legal/terms-of-service)).
- **Edad mínima de Telegram:** 18 años en la UE, el Reino Unido y Australia; no fija una edad para otras regiones ([ToS](https://telegram.org/tos/eu)). Para Ecuador no hay un mínimo claro, así que hay que tratarlo con cautela.
- **Ley de Ecuador:** la LOPDP exige el consentimiento de los representantes para tratar datos de menores, y la voz es un dato sensible.
- **Medidas para el piloto:**
  - Consentimiento informado de padres y colegio.
  - Código QR de un solo uso que caduque.
  - No guardar el número ni el audio más de lo necesario; transcribir y borrar.
  - Avisar de que es una IA.
  - Que el docente pueda ver las conversaciones.
  - Si no se puede garantizar el consentimiento, que los estudiantes menores de 13 años usen solo la web.
