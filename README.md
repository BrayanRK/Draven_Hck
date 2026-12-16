<div align="center">

# 👻 GhostSaver

**Bot de WhatsApp silencioso para capturar y guardar mensajes de una sola vista (ViewOnce).**

![Version](https://img.shields.io/badge/version-2.0-6f42c1?style=for-the-badge)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933?style=for-the-badge&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Platform](https://img.shields.io/badge/Termux%20%7C%20Windows%20%7C%20Linux-lightgrey?style=for-the-badge)

Solo el owner y el super owner pueden usarlo. Sin respuestas en chats ajenos. Sin rastro.

**GhostSaver funciona sin prefijo:** escribe `menu`, `vv` o `config`, sin punto al inicio.

</div>

---

## 📑 Contenido

- [Características](#-características)
- [Instalación](#-instalación)
- [Si aparece un error](#-si-aparece-un-error)
- [Configuración opcional](#️-configuración-opcional)
- [Mantener el bot corriendo](#-mantener-el-bot-corriendo)
- [Comandos](#-comandos)
- [Archivos guardados](#-archivos-guardados)
- [Seguridad](#-seguridad)
- [Tecnologías](#️-tecnologías)
- [Aviso legal](#️-aviso-legal)
- [Créditos](#-créditos)

---

## ✨ Características

| | Función | Detalle |
|---|---|---|
| 🤫 | **Silencio total** | Nunca responde en grupos ni en chats ajenos |
| 📷 | **Recuperación ViewOnce** | Responde al mensaje de una sola vista con `vv` para recuperarlo |
| 🛟 | **Rescate de `vv`** | Conserva temporalmente el mensaje y guarda una copia local hasta 30 días para ayudar a recuperarlo aunque WhatsApp quite las claves de la cita o el bot se reinicie |
| ✨ | **Interfaz renovada** | Menú y respuestas con un diseño compacto y uniforme |
| 🖼️ | **Portada del menú** | Imagen original de GhostSaver incluida junto al listado de comandos |
| 📂 | **Carpetas por número real** | Resuelve LID con el mapeo de WhatsApp o los participantes del grupo; usa `desconocido` si WhatsApp no revela el teléfono |
| 💾 | **3 modos de guardado** | Almacenamiento local, reenvío al bot, o ambos |
| 🗑️ | **AntiDelete** | Detecta mensajes eliminados y te los reenvía en privado |
| 📱 | **Termux + PC** | Detecta la plataforma automáticamente |
| 🔷 | **TypeScript estricto** | Tipado completo |
| ⚡ | **ultra-baileys** | Versión mejorada de Baileys |
| 🔄 | **Auto-reload** | Recarga comandos sin reiniciar al modificar archivos |
| 🧠 | **Persistencia** | El modo de guardado y el AntiDelete sobreviven reinicios |

### 🧭 Secciones del menú

- **MEDIA MENU:** `vv` recupera una foto, video o audio de una sola vista. Responde directamente a ese mensaje con `vv`.
- **OWNER MENU:** `restart` reinicia GhostSaver y `update` descarga la última versión del repositorio.
- **TOOLS MENU:** `config` muestra el estado; `saveset` elige dónde guardar; `antidelete` activa avisos de mensajes borrados; `alias` administra nombres alternativos para `vv`; `prefix` activa o desactiva el uso opcional del punto.

Al instalarlo, el prefijo está desactivado. Para usar cualquier comando, escríbelo sin punto.

---

## 🚀 Instalación

Sigue **solo** la sección de tu dispositivo. No necesitas saber programar.

### 📱 Android con Termux

#### 1. Instala Termux

Instala Termux desde [F-Droid](https://f-droid.org/packages/com.termux/) o desde [GitHub oficial](https://github.com/termux/termux-app/releases). No uses la versión antigua de Google Play. Si ya tienes Termux instalado, sigue con el paso 2.

#### 2. Ejecuta estos comandos, uno por uno

No pegues todos juntos. Copia un comando, pégalo en Termux, presiona Enter y espera a que termine antes de continuar.

```bash
pkg update -y
```

```bash
pkg upgrade -y
```

```bash
pkg install nodejs git -y
```

```bash
termux-setup-storage
```

Si Android pregunta por acceso a archivos, toca **Permitir**.

```bash
git clone https://github.com/BrayanRK/GhostSaver.git
```

```bash
cd GhostSaver
```

```bash
npm run setup
```

Espera a que termine. La última línea debe volver a mostrar el indicador de Termux. La instalación puede tardar varios minutos.

#### 3. Inicia el bot

```bash
npm start
```

Deja Termux abierto. Aparecerá un código QR grande hecho con caracteres.

#### 4. Vincula WhatsApp

En el teléfono que tiene la cuenta de WhatsApp que vas a conectar:

1. Abre **WhatsApp → ⋮ → Dispositivos vinculados**.
2. Toca **Vincular un dispositivo**.
3. Desbloquea el teléfono si te lo pide y escanea el QR que muestra GhostSaver.
4. Espera el mensaje **ONLINE · PROTEGIDO**.

Si GhostSaver y WhatsApp están en el mismo teléfono, muestra el QR en otro dispositivo o usa otra pantalla para escanearlo.

#### 5. Prueba el menú

Escribe `menu` en el chat **Tú** (el chat contigo mismo) de la cuenta vinculada. El prefijo está desactivado al principio, así que escribe `menu` sin punto. Para recuperar un mensaje de una sola vista, respóndelo con `vv`.

### 💻 Windows, Mac o Linux

#### 1. Instala los requisitos

- Instala **Node.js LTS 20 o superior** desde [nodejs.org](https://nodejs.org/en/download/).
- Instala **Git** desde [git-scm.com](https://git-scm.com/downloads).
- En Windows, abre **PowerShell**. En Mac o Linux, abre **Terminal**.

#### 2. Comprueba que se instalaron

Ejecuta cada comando por separado. Node debe mostrar `v20` o un número mayor.

```bash
node --version
```

```bash
npm --version
```

```bash
git --version
```

Si `node` muestra una versión menor que `v20`, instala una versión LTS más reciente de Node.js.

#### 3. Descarga e instala GhostSaver

Ejecuta cada comando por separado. Espera a que cada uno termine.

```bash
git clone https://github.com/BrayanRK/GhostSaver.git
```

```bash
cd GhostSaver
```

```bash
npm run setup
```

`npm run setup` descarga las dependencias y compila el bot. Espera hasta que termine.

#### 4. Inicia y vincula

```bash
npm start
```

Escanea el QR desde **WhatsApp → Dispositivos vinculados → Vincular un dispositivo**. Deja abierta la terminal. Cuando aparezca **ONLINE · PROTEGIDO**, abre el chat **Tú** y escribe `menu`.

### 🧩 ¿Qué comando escribo?

| Lo que quieres hacer | Comando inicial |
|---|---|
| Ver todos los comandos | `menu` |
| Recuperar un mensaje de una sola vista | Responde al mensaje con `vv` |
| Ver el estado del bot | `config` |

El prefijo viene **desactivado**, por eso los comandos se escriben sin punto. Si lo activas después con `prefix on`, escribe, por ejemplo, `.menu`.

### 🔁 Volver a iniciar GhostSaver

Si cerraste Termux o la terminal, vuelve a abrirla y escribe:

```bash
cd GhostSaver
```

```bash
npm start
```

No vuelvas a escanear el QR si ya aparece **ONLINE · PROTEGIDO**. La sesión queda guardada en el equipo.

## 🆘 Si aparece un error

| Lo que ves | Qué hacer |
|---|---|
| `node: command not found` o `npm: command not found` | Instala Node.js y vuelve a abrir la terminal. En Termux ejecuta `pkg install nodejs -y`. |
| `git: command not found` | Instala Git. En Termux ejecuta `pkg install git -y`. |
| `EALLOWGIT` al instalar | Entra a la carpeta con `cd GhostSaver` y ejecuta `npm run setup`. No uses `npm install` directamente. |
| `npm run setup` falla o la instalación quedó a medias | Entra a la carpeta y vuelve a ejecutar `npm run setup`; espera a que termine. |
| El QR cambió o aparece otro | Escanea el QR más reciente. Cierra cualquier otra copia de GhostSaver que esté usando la misma sesión. |
| Aparece `401` o dice que la sesión es inválida | GhostSaver conserva `auth_info` y se detiene para evitar borrar credenciales o mostrar QR en bucle. Haz una copia de `auth_info/`, elimina la sesión inválida y vuelve a iniciar para vincular un QR nuevo. |
| El bot no recibe `menu` | Envíalo en el chat **Tú** de la cuenta que escaneó el QR. El prefijo inicial está desactivado. |
| No puedes escanear el QR en el mismo teléfono | Abre el QR en una computadora u otro teléfono y escanéalo desde WhatsApp. |

Para detener GhostSaver, vuelve a la terminal y presiona **Ctrl + C**. En algunos teclados de Android, Ctrl está en la fila adicional de Termux.

## ⚙️ Configuración opcional

No tienes que editar ningún archivo para la instalación normal. GhostSaver guarda sus opciones en `settings.json`. Puedes cambiar el modo de guardado desde WhatsApp con `saveset storage`, `saveset forward` o `saveset chat`.

### 🔗 Variables de entorno para vinculación

Si ejecutas `npm start` en una terminal interactiva sin definir `WA_LINK_METHOD` y la sesión aún no está vinculada, GhostSaver te pedirá elegir entre **[1] Código QR** y **[2] Código de emparejamiento** antes de generar nada.

También puedes definir el método por variables de entorno (ver [.env.example](.env.example)):

| Variable | Valores | Default | Formato / Notas |
|---|---|---|---|
| `WA_LINK_METHOD` | `qr` \| `code` | `qr` | Selecciona vinculación por código QR (`qr`) o código numérico de 8 caracteres (`code`). Si falta o es inválido, usa `qr`. |
| `PHONE_NUMBER` | Dígitos | *(vacío)* | Obligatorio si `WA_LINK_METHOD=code`. **Solo dígitos**, incluyendo el código de país, **sin `+`, espacios ni guiones** (ejemplo: `573001234567`). Si falta o es inválido, degrada automáticamente a `qr`. |

Ejemplo para vincular con código numérico en Linux/Termux:

```bash
WA_LINK_METHOD=code PHONE_NUMBER=573001234567 npm start
```

Si quieres que **otro número** también pueda controlar el bot, abre `src/config.ts` y escribe su JID completo en `superOwnerJid`, por ejemplo:

```ts
superOwnerJid: "573001234567@s.whatsapp.net",
```

Guarda el archivo y reinicia GhostSaver. No compartas el QR ni la carpeta `auth_info`: dan acceso a la sesión de WhatsApp.

---

## 🔋 Mantener el bot corriendo

### 📱 En Termux

Android cierra las apps en segundo plano para ahorrar batería. Para que Termux (y el bot) no se cierren, haz **los 4 pasos** en orden.

#### 1️⃣ Fijar Termux con el candado

1. Abre la pantalla de **apps recientes** (las ventanas abiertas).
2. En la tarjeta de **Termux**, toca los **3 puntos** (⋮).
3. Toca **Bloquear** (el candadito 🔒) y déjalo **cerrado**.

> El nombre y la posición del candado cambian según la marca (Samsung, Xiaomi, Motorola, etc.), pero siempre está en ese menú de la tarjeta.

#### 2️⃣ Activar el wakelock

Evita que el CPU se duerma con la pantalla apagada. Hazlo cada vez que abras Termux, antes de iniciar el bot:

```bash
termux-wake-lock
```

También puedes bajar la barra de notificaciones y tocar **Acquire wakelock** en la notificación de Termux. Para liberarlo:

```bash
termux-wake-unlock
```

#### 3️⃣ Quitar la optimización de batería

Ve a **Ajustes → Apps → Termux → Batería** y elige **Sin restricciones** (*Unrestricted*). En algunos teléfonos está en **Ajustes → Batería → Uso de batería por app**.

> ⚠️ No uses el **Ahorro de batería**: puede ignorar el wakelock y matar el proceso.

#### 4️⃣ Android 12 o superior: desactivar el "Phantom Process Killer"

Android 12+ mata los procesos hijos que no lanzó el sistema, y el wakelock no lo evita. Si Termux se cierra solo o ves `[Process completed (signal 9)]`, desactiva esa restricción.

**Opción A (Android 14 o superior):** ve a **Ajustes → Opciones de desarrollador** y activa **Desactivar restricciones de procesos secundarios** (*Disable child process restrictions*).

**Opción B (Android 12 / 13):** por ADB, desde una PC o con la depuración inalámbrica:

```bash
adb shell "/system/bin/device_config put activity_manager max_phantom_processes 2147483647"
```

> ℹ️ Con Android 15 algunos teléfonos siguen cerrando procesos aun con todo esto activo (hay [reportes abiertos](https://github.com/termux/termux-app/issues/5150)). Si te pasa, deja Termux fijado con el candado y abierto en segundo plano.

### ♻️ Con PM2 (recomendado)

PM2 mantiene el bot en segundo plano y lo reinicia si falla.

**Instalar PM2** (una sola vez)

```bash
npm install -g pm2
```

**Iniciar GhostSaver**

```bash
pm2 start npm --name "ghostsaver" -- start
```

**Ver logs en vivo**

```bash
pm2 logs ghostsaver
```

**Ver estado**

```bash
pm2 status
```

**Reiniciar**

```bash
pm2 restart ghostsaver
```

**Detener**

```bash
pm2 stop ghostsaver
```

**Arrancar solo al reiniciar el sistema** (solo PC / Linux)

```bash
pm2 startup
```

```bash
pm2 save
```

> En Termux, PM2 no puede registrarse al arranque del sistema, pero mantiene el bot vivo mientras Termux siga abierto en segundo plano con el candado y el wakelock activos.

---

## 📋 Comandos

Todos los comandos responden **solo en el chat del bot** (el chat "Tú").

| Comando | Aliases | Descripción |
|---------|---------|-------------|
| `vv` | `viewonce`, `vo`, `ver` | Guarda el ViewOnce citado |
| `config` | `cfg`, `status` | Panel de estado del bot |
| `saveset <modo>` | `modo`, `savemode` | Cambia el modo de guardado |
| `antidelete <on/off>` | `ad` | Activa o desactiva el AntiDelete |
| `alias <list/add/remove>` | `aliases` | Gestiona los aliases de `vv` |
| `prefix <on/off>` | `pfx` | Activa o desactiva el prefijo `.` |
| `menu` | `help`, `comandos` | Lista todos los comandos |
| `restart` | `reboot` | Reinicia el bot |
| `update` | `actualizar` | Actualiza desde git |

> Si el prefijo está **activo**, agrégale `.` al inicio: `.vv`, `.menu`, etc.

### 💾 Modos de guardado (`saveset`)

| Modo | Descripción |
|------|-------------|
| `storage` | Solo guarda en el almacenamiento interno |
| `forward` | Guarda en disco **y** reenvía al chat del bot |
| `chat` | Solo reenvía al chat del bot (sin guardar en disco) |

---

## 📁 Archivos guardados

```
GhostSaver/
└── <numero_del_contacto>/
    ├── fotos/
    │   └── GhostSaver_01.jpg
    ├── videos/
    │   └── GhostSaver_01.mp4
    └── audios/
        └── GhostSaver_01.ogg
```

| Plataforma | Ruta |
|------------|------|
| Termux | `/storage/emulated/0/GhostSaver/` |
| PC | `~/GhostSaver/` |

---

## 🔐 Seguridad

- El bot **ignora en silencio** cualquier mensaje que no sea del owner o del super owner.
- Las credenciales de sesión viven en `auth_info/`, excluido del repositorio con `.gitignore`.
- La caché local de rescate de `/vv` se guarda en `.runtime/vivo-cache/`, se elimina tras 30 días o al superar 512 MB y también está excluida del repositorio.
- El `superOwner` está definido en `config.ts` para que siempre tenga acceso.

---

## 🛠️ Tecnologías

| Área | Herramienta |
|------|-------------|
| Runtime | Node.js 20+ con `tsx` |
| WhatsApp | `ultra-baileys` |
| Lenguaje | TypeScript estricto |
| Persistencia | `settings.json` (JSON plano) |
| Procesos | PM2 (opcional, recomendado) |

---

## ⚠️ Aviso legal

**GhostSaver se distribuye "tal cual", sin garantías de ningún tipo.** Al instalarlo y usarlo aceptas lo siguiente:

- **Uso bajo tu responsabilidad.** El autor no se hace responsable del mal uso de este software ni de los daños, pérdidas o consecuencias (legales, personales o de cualquier otro tipo) que se deriven de él.
- **Respeta la privacidad y la ley.** Guardar contenido de otras personas sin su consentimiento puede ser ilegal en tu país. Úsalo solo de forma legal y ética, y bajo las leyes que apliquen donde vives.
- **Riesgo de bloqueo.** WhatsApp puede suspender o bloquear los números que usen clientes no oficiales. El riesgo es tuyo; el autor no responde por cuentas baneadas.
- **Sin afiliación.** Este proyecto es independiente y no está afiliado, asociado, autorizado ni respaldado por WhatsApp LLC, Meta Platforms, Inc. ni ninguna de sus filiales. WhatsApp es una marca registrada de sus respectivos dueños.
- **Fines educativos.** El código se comparte con fines de aprendizaje y uso personal.

---

## 👻 Créditos

<div align="center">

Desarrollado por **[BrayanRK](https://github.com/BrayanRK)**

GhostSaver v2.0 — All rights reserved

</div>
