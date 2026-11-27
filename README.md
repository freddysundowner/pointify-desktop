# ReggyPOS Web POS

Browser point of sale for ReggyPOS shops (owners and attendants): sell, manage
products, stock, customers, purchases, expenses, bookings and reports. A small
Node.js server serves the web app and forwards its requests to your ReggyPOS API.

## Requirements
- Node.js 18+
- A running ReggyPOS API (`reggypos_api`)

## Install
```bash
cp .env.example .env     # set REGGYPOS_API_URL and SESSION_SECRET
npm run build            # installs and builds the client and server
npm start                # http://localhost:3001
```
Production: `pm2 start npm --name reggypos-web -- start`, with nginx and HTTPS in front.

## Network receipt printers
`agent/` contains the optional print agent for ESC/POS network printers on the
shop's local network. See `agent/README.md`.
