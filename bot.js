const qrcodeTerminal = require("qrcode-terminal");
const QRCode = require("qrcode");
const { Client, LocalAuth } = require("whatsapp-web.js");
const http = require("http");
const path = require("path");
const fs = require("fs");
const axios = require("axios");

// Variables de estado del bot
let botStatus = "iniciando";
let currentQR = null;
let qrImageBase64 = null;

// Servidor HTTP con página web para QR
const server = http.createServer(async (req, res) => {
    if (req.url === "/api/status") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ 
            status: botStatus, 
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            hasQR: !!currentQR
        }));
        return;
    }
    
    // Página principal con QR
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    
    let qrSection = "";
    if (botStatus === "conectado") {
        qrSection = `
            <div style="text-align: center; padding: 40px;">
                <div style="font-size: 80px;">✅</div>
                <h2 style="color: #25D366;">Bot Conectado</h2>
                <p>El bot de WhatsApp está funcionando correctamente.</p>
            </div>
        `;
    } else if (qrImageBase64) {
        qrSection = `
            <div style="text-align: center; padding: 20px;">
                <h2>Escanea el código QR con WhatsApp</h2>
                <p style="color: #666;">WhatsApp > Configuración > Dispositivos vinculados > Vincular dispositivo</p>
                <div style="background: white; padding: 20px; display: inline-block; border-radius: 10px; margin: 20px;">
                    <img src="${qrImageBase64}" alt="Código QR" style="max-width: 300px;">
                </div>
                <p style="color: #999; font-size: 12px;">El código se actualiza automáticamente cada 20 segundos</p>
            </div>
        `;
    } else {
        qrSection = `
            <div style="text-align: center; padding: 40px;">
                <div style="font-size: 40px;">⏳</div>
                <h2>Iniciando bot...</h2>
                <p>Espera mientras se genera el código QR.</p>
                <p style="color: #999; font-size: 12px;">La página se actualizará automáticamente.</p>
            </div>
        `;
    }
    
    const html = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="refresh" content="5">
        <title>Altanet Bot - WhatsApp</title>
        <style>
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
                background: linear-gradient(135deg, #075E54 0%, #128C7E 100%);
                min-height: 100vh;
                margin: 0;
                display: flex;
                justify-content: center;
                align-items: center;
            }
            .container {
                background: white;
                border-radius: 20px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.3);
                max-width: 500px;
                width: 90%;
                overflow: hidden;
            }
            .header {
                background: #25D366;
                color: white;
                padding: 20px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 24px;
            }
            .status {
                padding: 10px 20px;
                background: #f5f5f5;
                text-align: center;
                font-size: 14px;
                color: #666;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🤖 Altanet Telecom Bot</h1>
            </div>
            ${qrSection}
            <div class="status">
                Estado: <strong>${botStatus}</strong> | Uptime: ${Math.floor(process.uptime())}s
            </div>
        </div>
    </body>
    </html>
    `;
    
    res.end(html);
});

server.listen(5000, "0.0.0.0", () => {
    console.log("Servidor web corriendo en puerto 5000 - Abre la URL para ver el QR");
});

// Rutas de archivos
const menuPath = path.join(__dirname, "mensajes", "menu.txt");
const pagoPath = path.join(__dirname, "mensajes", "pagos.txt");
const planPath = path.join(__dirname, "mensajes", "planes.txt");
const clientePath = path.join(__dirname, "backup", "clientes.csv");

// Variables para almacenar contenido (se recargan dinámicamente)
let menu = "";
let arrayPagos = [];
let arrayPlanes = [];
let lineas = [];

// Función para recargar todos los archivos de mensajes y clientes
function recargarArchivos() {
    try {
        // Recargar menú
        menu = fs.readFileSync(menuPath, "utf8");

        // Recargar métodos de pago
        const metodosPagos = fs.readFileSync(pagoPath, "utf8");
        arrayPagos = metodosPagos.split(",");

        // Recargar planes
        const planes = fs.readFileSync(planPath, "utf8");
        arrayPlanes = planes.split(",");

        // Recargar clientes
        const clientes = fs.readFileSync(clientePath, "utf8");
        lineas = clientes.split("\n");

        console.log(
            `[${new Date().toLocaleString("es-VE")}] Archivos recargados: menu.txt, pagos.txt, planes.txt, clientes.csv`,
        );
    } catch (error) {
        console.error("Error al recargar archivos:", error);
    }
}

// Cargar archivos al iniciar
recargarArchivos();

process.on("unhandledRejection", (reason, promise) => {
    console.error("Unhandled Rejection at:", promise);
    console.error("Reason:", reason);
});

//funcion para precio del dolar
var precioEnBs = 0;
var ultimaActualizacionDolar = null;

async function obtenerPrecioDolar() {
    try {
        const response = await axios.get(
            "https://open.er-api.com/v6/latest/USD",
        );
        const precios = response.data.rates;
        precioEnBs = precios.VES;
        ultimaActualizacionDolar = new Date();
        console.log(
            `[${ultimaActualizacionDolar.toLocaleString("es-VE")}] Precio dólar actualizado: ${precioEnBs} Bs`,
        );
    } catch (error) {
        console.error("Error al obtener precio del dólar:", error);
    }
}

// Obtener precio al iniciar
obtenerPrecioDolar();

// Actualizar precio del dólar cada 24 horas (86400000 ms)
setInterval(
    () => {
        console.log("Actualizando tasa del dólar...");
        obtenerPrecioDolar();
    },
    24 * 60 * 60 * 1000,
);

const salir =
    'Bot de administración desconectado. ¡Que tengas un buen día! 👋🏻\nCuando quieras volver, solo escribe "Altanet"';

const authPath = path.resolve(__dirname, ".wwebjs_auth");
console.log("Ruta de autenticación:", authPath);

// Limpiar locks al iniciar
const sessionPath = path.join(authPath, "session-altanet-bot");
const lockFiles = ["SingletonLock", "SingletonCookie", "SingletonSocket"];
lockFiles.forEach(lockFile => {
    const lockPath = path.join(sessionPath, lockFile);
    try {
        if (fs.existsSync(lockPath)) {
            fs.unlinkSync(lockPath);
            console.log(`Lock eliminado: ${lockFile}`);
        }
    } catch (e) {
        // Ignorar errores
    }
});

// Detectar ruta de Chromium disponible
const chromiumPaths = [
    "/nix/store/qa9cnw4v5xkxyip6mb9kxqfq1z4x2dx1-chromium-138.0.7204.100/bin/chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
];

let executablePath = null;
for (const chromePath of chromiumPaths) {
    if (fs.existsSync(chromePath)) {
        executablePath = chromePath;
        console.log("Chromium encontrado en:", chromePath);
        break;
    }
}

if (!executablePath) {
    console.log("Usando Chromium incluido en puppeteer");
}

const puppeteerConfig = {
    headless: true,
    args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu",
        "--single-process",
        "--headless=new",
    ],
};

if (executablePath) {
    puppeteerConfig.executablePath = executablePath;
}

const client = new Client({
    authStrategy: new LocalAuth({
        clientId: "altanet-bot-new",
        dataPath: authPath,
    }),
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
    },
    puppeteer: puppeteerConfig,
});

// Objeto para guardar sesiones activas
const sesionesActivas = {};

// Cola de chats pendientes para marcar como no leídos
const chatsNoLeidos = new Set();

// Procesar cola de chats no leídos periódicamente
setInterval(async () => {
    if (chatsNoLeidos.size === 0) return;

    // Copiar y limpiar la cola
    const chatsAProcesar = Array.from(chatsNoLeidos);
    chatsNoLeidos.clear();

    // Presionar Escape para salir del chat activo
    try {
        const page = client.pupPage;
        if (page) {
            await page.keyboard.press("Escape");
            await new Promise((resolve) => setTimeout(resolve, 300));
        }
    } catch (e) {
        // Ignorar error si no hay página
    }

    // Marcar cada chat como no leído
    for (const chatId of chatsAProcesar) {
        try {
            const chat = await client.getChatById(chatId);
            await chat.markUnread();
            await new Promise((resolve) => setTimeout(resolve, 200));
        } catch (e) {
            console.log(`Error marcando no leído ${chatId}:`, e.message);
        }
    }
}, 2000); // Cada 2 segundos

client.on("qr", async (qr) => {
    currentQR = qr;
    botStatus = "esperando_qr";
    
    // Generar QR como imagen base64 para la página web
    try {
        qrImageBase64 = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
        console.log("Código QR generado - Abre la página web para escanearlo");
    } catch (err) {
        console.error("Error generando QR:", err);
    }
    
    // También mostrar en terminal
    qrcodeTerminal.generate(qr, { small: true });
});

client.on("ready", () => {
    console.log("El bot está listo para usar!");
    botStatus = "conectado";
    currentQR = null;
    qrImageBase64 = null;
});

client.on("authenticated", () => {
    console.log("Autenticación exitosa!");
    botStatus = "autenticado";
});

client.on("auth_failure", (msg) => {
    console.error("Error de autenticación:", msg);
    botStatus = "error_auth";
});

client.on("disconnected", (reason) => {
    console.log("Bot desconectado:", reason);
    botStatus = "desconectado";
});

client.on("loading_screen", (percent, message) => {
    console.log(`Cargando: ${percent}% - ${message}`);
    botStatus = `cargando_${percent}`;
});

client.on("message", async (message) => {
    // Ignorar mensajes de estado, broadcasts y mensajes vacíos
    if (message.from === "status@broadcast") {
        return;
    }

    // Ignorar mensajes vacíos o que solo contienen espacios (excepto imágenes y documentos)
    if (!message.body || message.body.trim() === "") {
        // Permitir imágenes y documentos aunque no tengan texto
        if (message.type !== "image" && message.type !== "document") {
            console.log(`[DEBUG] Mensaje vacío ignorado de ${message.from}`);
            return;
        }
    }
    const body = (message.body || "").toLowerCase().trim();
    const from = message.from;

    console.log(
        `[DEBUG] Mensaje recibido de ${from}: "${message.body}" | Tipo: ${message.type}`,
    );

    // Crear clave de sesión única para cada usuario (funciona en grupos y chats individuales)
    const isGroup = from.endsWith("@g.us");
    const sessionKey =
        isGroup && message.author ? `${from}:${message.author}` : from;

    // Inicializa la sesión si no existe
    if (!sesionesActivas[sessionKey]) {
        sesionesActivas[sessionKey] = {
            activo: true,
            mensajes: [],
            fechaInicio: new Date(),
            esperandoOpcion: false,
            esperandoCedula: false,
            nombreCliente: "",
            razonCliente: false,
            timeoutId: null,
            chatId: from,
        };
        console.log(`Sesión iniciada para: ${sessionKey}`);
    }

    // Referencia a la sesión del usuario actual
    const sesion = sesionesActivas[sessionKey];

    // Cancelar timeout anterior si el usuario escribe algo
    if (sesion.timeoutId) {
        clearTimeout(sesion.timeoutId);
        sesion.timeoutId = null;
    }

    // Guarda el mensaje en la sesión
    sesion.mensajes.push({ mensaje: message.body, fecha: new Date() });

    //===================================

    // Responde si contiene saludo

    if (sesion.esperandoOpcion == false) {
        if (
            body.includes("hola") ||
            body.includes("buenos") ||
            body.includes("buen") ||
            body.includes("buenas") ||
            body.includes("altanet")
        ) {
            // Recargar archivos de mensajes y clientes al iniciar nuevo chat
            recargarArchivos();
            sesion.esperandoOpcion = "principal";
            await message.reply(
                `🙌¡Hola! Bienvenid@ al área administrativa de Altanet Telecom.\n${menu}`,
            );
            chatsNoLeidos.add(message.from);
            return;
        }
    }
    // Solo valida la opción si está esperando una respuesta
    if (sesion.esperandoOpcion == "principal") {
        if (
            body == 1 ||
            body == 2 ||
            body == 3 ||
            body == 4 ||
            body == 5 ||
            body == 0
        ) {
            // Aquí procesas la opción válida

            switch (body) {
                case "1": //saldo del cliente
                    sesion.esperandoOpcion = "saldo";
                    sesion.esperandoCedula = true;
                    await message.reply(
                        `Ingrese la cédula del propietario del contrato por favor`,
                    );
                    chatsNoLeidos.add(message.from);
                    return;
                case "2": //métodos de pagos
                    sesion.esperandoOpcion = "metodoP";
                    sesion.esperandoCedula = true;
                    await message.reply(
                        `Ingrese la cédula del propietario del contrato por favor`,
                    );
                    chatsNoLeidos.add(message.from);
                    return;

                case "3": //asesor de ventas
                    sesion.esperandoOpcion = "asesor";
                    sesion.esperandoCedula = false;
                    await message.reply(
                        `Por favor, ingrese su *nombre completo*:`,
                    );
                    chatsNoLeidos.add(message.from);
                    return;
                case "4": //incidentes con la red
                    sesion.esperandoOpcion = "incidente";
                    sesion.esperandoCedula = false;
                    await message.reply(
                        `Por favor, ingrese su *nombre completo*:`,
                    );
                    chatsNoLeidos.add(message.from);
                    return;

                case "5": //REPORTAR PAGO
                    sesion.esperandoOpcion = "reportarPago";
                    sesion.esperandoCedula = true;
                    await message.reply(
                        `Ingrese la cédula del propietario del contrato por favor`,
                    );
                    chatsNoLeidos.add(message.from);
                    return;
                case "0": //salir del Bot
                    await message.reply(salir);
                    sesion.esperandoOpcion = false;
                    chatsNoLeidos.add(message.from);
                    return;
            }
        } else {
            await message.reply(
                "❗ Por favor, envía solo una de las opciones mencionadas: 1, 2, 3, 4 o 0",
            );
            chatsNoLeidos.add(message.from);
        }
        return;
    }

    //saldo del cliente
    //=======================================
    if (sesion.esperandoOpcion === "saldo" && sesion.esperandoCedula) {
        if (body === "0") {
            //menu primcipal
            sesion.esperandoOpcion = "principal";
            sesion.esperandoCedula = false;
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        var cedula_buscar = "";
        var nombre_cliente = "";
        for (let i = 1; i < lineas.length; i++) {
            var linea = lineas[i];
            var datos = linea.split(";");
            var cedula_cliente = datos[6]?.trim() || "";

            if (body.trim() == cedula_cliente.trim()) {
                // Aquí puedes continuar procesando cuando la cédula coincide
                // ...
                nombre_cliente = datos[1]?.trim() || ""; //nombre del cliente
                cedula_buscar = cedula_cliente;
                console.log(cedula_buscar);
                break; // Salir del bucle porque se encontró la cédula
            } else {
                // no es cliente de la compañía
            }
        }

        if (body.trim() == cedula_buscar.trim()) {
            sesion.esperandoCedula = false;
            sesion.esperandoOpcion = "p";
            await message.reply(arrayPlanes[0]);
            chatsNoLeidos.add(message.from);
            console.log("Nuevo estado:", sesion.esperandoOpcion);
            return;
        } else {
            var error = `❗La cédula ingresada no corresponde\na ningún cliente, ingresa una nuevamente\n*O ingrese:*\n0-Para regresar al menu principal`;
            await message.reply(error.trim());
        }
    }

    //plan del cliente
    if (sesion.esperandoOpcion === "p" && sesion.esperandoCedula == false) {
        //dar elegir los planes del cliente

        if (body == 1 || body == 2 || body == 3 || body == 4 || body == 0) {
            switch (body) {
                case "1":
                    var bolivares = arrayPlanes[1].trim() * precioEnBs;
                    await message.reply(
                        arrayPlanes[1].trim() +
                            " Dolares\n" +
                            bolivares.toFixed(2) +
                            " Bolivares\n" +
                            arrayPlanes[5].trim(),
                    ); //plan Megas
                    chatsNoLeidos.add(message.from);
                    return;
                case "2":
                    var bolivares = arrayPlanes[2].trim() * precioEnBs;
                    await message.reply(
                        arrayPlanes[2].trim() +
                            " Dolares\n" +
                            bolivares.toFixed(2) +
                            " Bolivares\n" +
                            arrayPlanes[5].trim(),
                    ); //plan Megas
                    chatsNoLeidos.add(message.from);
                    return;
                case "3":
                    var bolivares = arrayPlanes[3].trim() * precioEnBs;
                    await message.reply(
                        arrayPlanes[3].trim() +
                            " Dolares\n" +
                            bolivares.toFixed(2) +
                            " Bolivares\n" +
                            arrayPlanes[5].trim(),
                    ); //Plan Premiun
                    chatsNoLeidos.add(message.from);
                    return;
                case "4":
                    var bolivares = arrayPlanes[4].trim() * precioEnBs;
                    //Plan Platino
                    await message.reply(
                        arrayPlanes[4].trim() +
                            " Dolares\n" +
                            bolivares.toFixed(2) +
                            " Bolivares\n" +
                            arrayPlanes[5].trim(),
                    );
                    chatsNoLeidos.add(message.from);
                    return;
                case "0":
                    sesion.esperandoOpcion = "principal";
                    await message.reply(menu);
                    chatsNoLeidos.add(message.from);
                    return; //menu primcipal
            }
        } else {
            await message.reply(
                "❗ Por favor, envía solo una de las opciones mencionadas: 1, 2, 3, 4 o 0",
            );
        }
    }
    //===============================

    //metodos de pagos - validación de cédula

    if (sesion.esperandoOpcion === "metodoP" && sesion.esperandoCedula) {
        if (body === "0") {
            //menu principal
            sesion.esperandoOpcion = "principal";
            sesion.esperandoCedula = false;
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        var cedula_buscar = "";
        var nombre_cliente = "";
        for (let i = 1; i < lineas.length; i++) {
            var linea = lineas[i];
            var datos = linea.split(";");
            var cedula_cliente = datos[6]?.trim() || "";

            if (body.trim() == cedula_cliente.trim()) {
                nombre_cliente = datos[1]?.trim() || "";
                cedula_buscar = cedula_cliente;
                console.log(cedula_buscar);
                break;
            }
        }

        if (body.trim() == cedula_buscar.trim()) {
            sesion.esperandoCedula = false;
            sesion.nombreCliente = nombre_cliente;
            await message.reply(arrayPagos[0]);
            chatsNoLeidos.add(message.from);
            console.log("Nuevo estado:", sesion.esperandoOpcion);
            return;
        } else {
            var error = `❗La cédula ingresada no corresponde\na ningún cliente, ingresa una nuevamente\n*O ingrese:*\n0-Para regresar al menu principal`;
            await message.reply(error.trim());
        }
    }

    //metodos de pagos - selección de método

    if (
        sesion.esperandoOpcion === "metodoP" &&
        sesion.esperandoCedula == false
    ) {
        if (body == 1 || body == 2 || body == 3 || body == 4 || body == 0) {
            switch (body) {
                case "1":
                    await message.reply(arrayPagos[1].trim());
                    chatsNoLeidos.add(message.from);
                    return; //Cuenta Zelle

                case "2": //Cuenta Binance
                    await message.reply(arrayPagos[2].trim());
                    chatsNoLeidos.add(message.from);
                    return;

                case "3": //transferencia
                    await message.reply(arrayPagos[3].trim());
                    chatsNoLeidos.add(message.from);
                    return;

                case "4": //transferencia
                    await message.reply(arrayPagos[4].trim());
                    chatsNoLeidos.add(message.from);
                    return;

                case "0": //primcipal
                    await message.reply(menu);
                    sesion.esperandoOpcion = "principal";
                    chatsNoLeidos.add(message.from);
                    return; //menu primcipal
            }
        } else {
            await message.reply(
                "❗ Por favor, envía solo una de las opciones mencionadas: 1, 2, 3, 4 o 0",
            );
        }
    }
    //==================================================
    //asesor de ventas

    if (sesion.esperandoOpcion === "asesor") {
        if (body === "0") {
            //menu principal
            sesion.esperandoOpcion = "principal";
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        // Guardar el nombre y pedir la razón
        sesion.nombreCliente = body.trim();
        sesion.esperandoOpcion = "razon";
        await message.reply(`Razón de su solicitud:`);
        chatsNoLeidos.add(message.from);
        console.log("Nombre recibido:", sesion.nombreCliente);
        return;
    }

    //razon
    if (sesion.esperandoOpcion === "razon") {
        await message.reply(
            `Gracias ${sesion.nombreCliente}, He registrado su solicitud. En breve será atendido por un asesor de ventas.`,
        );
        chatsNoLeidos.add(message.from);

        // Establecer estado de espera y programar mensaje de despedida en 10 minutos
        sesion.esperandoOpcion = "esperandoAsesor";
        const chatId = sesion.chatId;

        sesion.timeoutId = setTimeout(
            async () => {
                try {
                    const chat = await client.getChatById(chatId);
                    await chat.sendMessage(
                        `Cuando quieras volver, solo escribe "Altanet"`,
                    );
                    chatsNoLeidos.add(message.from);
                    sesion.esperandoOpcion = false;
                    sesion.timeoutId = null;
                    console.log(
                        `[Timeout] Sesión cerrada por inactividad: ${chatId}`,
                    );
                } catch (error) {
                    console.error("Error al enviar mensaje de timeout:", error);
                }
            },
            10 * 60 * 1000,
        ); // 10 minutos

        console.log(`[Timer] Temporizador de 10 min iniciado para: ${chatId}`);
        return;
    }

    // Si está esperando al asesor y escribe algo, cancelar timeout y volver al menú
    if (sesion.esperandoOpcion === "esperandoAsesor") {
        if (sesion.timeoutId) {
            clearTimeout(sesion.timeoutId);
            sesion.timeoutId = null;
        }
        sesion.esperandoOpcion = false;
        // Continuar procesando el mensaje normalmente (el usuario inicia nuevo chat)
    }

    //==========================================
    //incidentes

    if (sesion.esperandoOpcion === "incidente") {
        if (body === "0") {
            //menu principal
            sesion.esperandoOpcion = "principal";
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        // Guardar el nombre y pedir el incidente
        sesion.nombreCliente = body.trim();
        sesion.esperandoOpcion = "razonR";
        await message.reply(`¿Cuál es el incidente que desea reportar?`);
        chatsNoLeidos.add(message.from);
        console.log("Nombre recibido:", sesion.nombreCliente);
        return;
    }

    //razon de incidente
    if (sesion.esperandoOpcion === "razonR") {
        await message.reply(`De click al link para escribir a soporte técnico`);
        await message.reply(
            `https://api.whatsapp.com/send?phone=584126356538&text=${encodeURIComponent(body)}`,
        );
        await message.reply(`Cuando quieras volver, solo escribe "Altanet"`);
        chatsNoLeidos.add(message.from);
        sesion.esperandoOpcion = false;
        return;
    }
    //===============================
    // REPORTAR PAGO - validación de cédula
    if (sesion.esperandoOpcion === "reportarPago" && sesion.esperandoCedula) {
        if (body === "0") {
            sesion.esperandoOpcion = "principal";
            sesion.esperandoCedula = false;
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        var cedula_buscar = "";
        var nombre_cliente = "";
        for (let i = 1; i < lineas.length; i++) {
            var linea = lineas[i];
            var datos = linea.split(";");
            var cedula_cliente = datos[6]?.trim() || "";

            if (body.trim() == cedula_cliente.trim()) {
                nombre_cliente = datos[1]?.trim() || "";
                cedula_buscar = cedula_cliente;
                break;
            }
        }

        if (body.trim() == cedula_buscar.trim()) {
            sesion.esperandoCedula = false;
            sesion.esperandoOpcion = "esperandoComprobante";
            sesion.nombreCliente = nombre_cliente;
            await message.reply(
                `✅ Cliente encontrado: *${nombre_cliente}*\n\n` +
                    `Por favor, envíe su comprobante de pago (imagen o captura de pantalla).\n\n` +
                    `O escriba *0* para volver al menú principal.`,
            );
            return;
        } else {
            await message.reply(
                `❗La cédula ingresada no corresponde a ningún cliente.\n` +
                    `Ingrese nuevamente o escriba *0* para volver al menú.`,
            );
            return;
        }
    }

    // REPORTAR PAGO - esperando comprobante (imagen)
    if (sesion.esperandoOpcion === "esperandoComprobante") {
        if (body === "0") {
            sesion.esperandoOpcion = "principal";
            await message.reply(menu);
            chatsNoLeidos.add(message.from);
            return;
        }

        // Verificar si el mensaje es una imagen
        if (message.type === "image") {
            // El cliente envió una imagen
            await message.reply(
                `✅ *¡Comprobante recibido!*\n\n` +
                    `Gracias *${sesion.nombreCliente}*, hemos recibido tu comprobante de pago.\n\n` +
                    `Nuestro equipo lo revisará y actualizará tu cuenta en las próximas horas.\n\n` +
                    `¿Necesitas algo más?\n${menu}`,
            );
            chatsNoLeidos.add(message.from);
            sesion.esperandoOpcion = "principal";
            return;
        } else {
            // No es una imagen, pedir que envíe la imagen
            await message.reply(
                `❗ Por favor, envíe una *imagen* del comprobante de pago.\n\n` +
                    `O escriba *0* para volver al menú principal.`,
            );
            chatsNoLeidos.add(message.from);
        }
    }

    //====================================================
});

client.initialize();

// Para ver sesiones activas (puedes usar esto en otro lugar o para debugging)
setInterval(() => {
    console.log("Sesiones activas:", Object.keys(sesionesActivas));
}, 60000); // Cada minuto
