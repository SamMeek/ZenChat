// Minimal real-time chat server: Node 18+ recommended
const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
app.use(express.static('public')); // serve index.html, css, js

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

/** Track connected users */
const clients = new Map(); // ws -> {name}

function broadcast(data, except = null) {
    const msg = JSON.stringify(data);
    for (const ws of wss.clients) {
        if (ws.readyState === WebSocket.OPEN && ws !== except) {
            ws.send(msg);
        }
    }
}

function sendUserList() {
    const users = [...clients.values()].map(u => u.name).filter(Boolean);
    broadcast({ type: 'users', users });
}

wss.on('connection', (ws) => {
    clients.set(ws, { name: null });

    ws.on('message', (raw) => {
        let data;
        try { data = JSON.parse(raw); } catch { return; }

        if (data.type === 'join') {
            clients.get(ws).name = String(data.name || 'Anonymous').slice(0, 24).trim() || 'Anonymous';
            ws.send(JSON.stringify({ type: 'joined', name: clients.get(ws).name }));
            broadcast({ type: 'system', text: `${clients.get(ws).name} joined the chat` });
            sendUserList();
        }

        if (data.type === 'message') {
            const name = clients.get(ws).name || 'Anonymous';
            const text = String(data.text || '').slice(0, 500);
            if (text) broadcast({ type: 'message', name, text, ts: Date.now() });
        }

        if (data.type === 'typing') {
            const name = clients.get(ws).name || 'Someone';
            broadcast({ type: 'typing', name }, ws); // notify others
        }
    });

    ws.on('close', () => {
        const info = clients.get(ws);
        clients.delete(ws);
        if (info?.name) {
            broadcast({ type: 'system', text: `${info.name} left the chat` });
            sendUserList();
        }
    });

    // Optional: heartbeat to clean up dead sockets
    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));
});

const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
        if (!ws.isAlive) return ws.terminate();
        ws.isAlive = false;
        ws.ping();
    });
}, 30000);

wss.on('close', () => clearInterval(interval));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ Chat server running → http://localhost:${PORT}`);
});
