# Altanet Telecom WhatsApp Bot

## Overview
This is a WhatsApp chatbot for Altanet Telecom, a telecommunications company. The bot provides automated customer service for clients, allowing them to:
- Check account balances
- View available payment methods
- Request assistance from sales advisors
- Report network incidents

## Project Structure
```
.
├── bot.js                 # Main bot application
├── package.json           # Node.js dependencies
├── mensajes/              # Message templates
│   ├── menu.txt          # Main menu text
│   ├── pagos.txt         # Payment methods information
│   ├── planes.txt        # Service plans information
│   ├── pagoMovil.txt     # Mobile payment details
│   └── precioPlanes.txt  # Plan pricing
├── backup/
│   └── clientes.csv      # Customer database (CSV format)
└── .gitignore            # Git ignore file
```

## Technology Stack
- **Runtime**: Node.js
- **Main Library**: whatsapp-web.js (WhatsApp Web API wrapper)
- **Dependencies**:
  - axios: For fetching currency exchange rates (USD to VES)
  - qrcode-terminal: For displaying QR codes in the terminal
  - puppeteer: Browser automation (used by whatsapp-web.js)

## Configuration

### System Requirements
The bot requires Chromium and various system libraries to run properly. These are automatically installed in the Replit environment:
- Chromium browser
- X11 libraries (for headless browser)
- Graphics libraries (Mesa, libgbm, etc.)

### Bot Configuration
The bot is configured to use the system Chromium installation with the following Puppeteer arguments:
- `--no-sandbox`: Disables sandboxing (required in containerized environments)
- `--disable-setuid-sandbox`: Additional sandbox disabling
- `--disable-dev-shm-usage`: Uses /tmp instead of /dev/shm
- `--disable-gpu`: Disables GPU hardware acceleration
- `--no-first-run`: Skips first run wizards
- `--no-zygote`: Disables zygote process

## Features

### 1. Account Balance Inquiry
Clients can check their service plan pricing by providing their ID number (cedula).

### 2. Payment Methods
The bot provides information about available payment options:
- Zelle
- Binance
- Mobile payments (Pago Móvil)
- Bank transfers

### 3. Sales Assistance
Clients can request to speak with a sales advisor by providing their information.

### 4. Network Incident Reporting
Clients can report network issues and are redirected to technical support via WhatsApp.

## Session Management
The bot maintains active sessions for each user to track conversation state:
- Session data is stored in memory
- WhatsApp authentication session is saved to `whatsapp-session.json`
- Each user interaction is tracked with their WhatsApp phone number

## Currency Exchange
The bot automatically fetches the current USD to VES (Venezuelan Bolívar) exchange rate from the open.er-api.com API:
- Initial fetch on startup
- Automatic update every 24 hours
- Displays timestamp with each update in logs

## Workflow
The project has one workflow configured:
- **WhatsApp Bot**: Runs `node bot.js` in console mode

## First-Time Setup
When you first run the bot:
1. A QR code will be displayed in the console
2. Scan the QR code with WhatsApp on your phone (WhatsApp > Settings > Linked Devices > Link a Device)
3. Once authenticated, the session will be saved for future runs

## Customer Database
The bot reads customer information from `backup/clientes.csv` with the following fields:
- ID Cliente
- Nombre Cliente
- Servicio
- IP
- Estado
- Plan
- Cédula (ID number - used for customer lookup)
- Dirección
- Teléfono
- Fecha de Instalación

## Deployment
The bot is configured for 24/7 operation using Replit's VM deployment:
- Deployment type: VM (always running)
- Command: `node bot.js`
- Suitable for bots that need to maintain persistent connections

## Recent Changes
- **2025-12-01**: Bot now only responds to individual chats
  - Group messages are ignored completely
  - Bot only interacts with users in private/direct chats

- **2025-12-01**: Added dynamic file reloading
  - Message files (menu.txt, pagos.txt, planes.txt) and client database (clientes.csv) are reloaded when a user starts a new chat
  - Changes to these files are reflected immediately without restarting the bot
  - Logs show timestamp when files are reloaded

- **2025-12-01**: Added 24/7 deployment and automatic dollar rate updates
  - Configured VM deployment for continuous operation
  - Dollar rate now updates automatically every 24 hours
  - Added timestamp logging for rate updates
  - All menu options now require cedula validation before showing information

- **2025-12-01**: Fixed multi-user session management
  - Created unique session keys that combine group ID + author ID for group chats
  - Each user now has their own independent conversation flow
  - Session state (esperandoOpcion, esperandoCedula, nombreCliente) is now properly scoped per-user
  - Fixed conversation reset logic to properly end sessions

- **2025-12-01**: Initial Replit environment setup
  - Installed system dependencies for Chromium
  - Configured bot to use system Chromium instead of bundled version
  - Created workflow for running the bot
  - Added .gitignore for Node.js projects
  - Converted file to Unix line endings

## Notes
- This is a backend bot application (no frontend)
- The bot runs continuously and responds to WhatsApp messages
- Session data is persisted between restarts
- Customer data is read from a CSV file on startup
