let ws;
let myName = null;
const messagesEl = document.getElementById('messages');
const usersEl = document.getElementById('users');
const typingEl = document.getElementById('typing');

const nameInput = document.getElementById('nameInput');
const joinBtn = document.getElementById('joinBtn');
const msgInput = document.getElementById('msgInput');
const sendBtn = document.getElementById('sendBtn');

function addMessage({ type = 'message', name, text, ts = Date.now() }) {
    const li = document.createElement('li');
    li.className = type === 'system' ? 'msg system' : 'msg';
    if (type === 'system') {
        li.textContent = text;
    } else {
        const meta = document.createElement('div');
        meta.className = 'meta';
        const time = new Date(ts).toLocaleTimeString();
        meta.textContent = `${name || 'Anonymous'} • ${time}`;
        const body = document.createElement('div');
        body.className = 'text';
        body.textContent = text;
        li.appendChild(meta);
        li.appendChild(body);
    }
    messagesEl.appendChild(li);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setUsers(list) {
    usersEl.innerHTML = '';
    list.forEach(u => {
        const li = document.createElement('li');
        li.textContent = u;
        usersEl.appendChild(li);
    });
}

function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}`);

    ws.addEventListener('open', () => {
        console.log('Connected');
        if (myName) ws.send(JSON.stringify({ type: 'join', name: myName }));
    });

    ws.addEventListener('message', (ev) => {
        let data;
        try { data = JSON.parse(ev.data); } catch { return; }

        if (data.type === 'joined') {
            // server confirmed your final name (may be trimmed)
            myName = data.name;
        }

        if (data.type === 'message' || data.type === 'system') {
            addMessage(data);
        }

        if (data.type === 'users') {
            setUsers(data.users);
        }

        if (data.type === 'typing') {
            if (data.name !== myName) {
                typingEl.textContent = `${data.name} is typing…`;
                clearTimeout(typingEl._t);
                typingEl._t = setTimeout(() => (typingEl.textContent = ''), 1200);
            }
        }
    });

    ws.addEventListener('close', () => {
        addMessage({ type: 'system', text: 'Disconnected. Reconnecting…' });
        setTimeout(connect, 1000);
    });
}

joinBtn.addEventListener('click', () => {
    const name = nameInput.value.trim() || 'Anonymous';
    myName = name;
    nameInput.disabled = true;
    joinBtn.disabled = true;
    msgInput.disabled = false;
    sendBtn.disabled = false;
    if (ws?.readyState === 1) {
        ws.send(JSON.stringify({ type: 'join', name: myName }));
    }
});

msgInput.addEventListener('input', () => {
    if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'typing' }));
});

function sendMessage() {
    const text = msgInput.value.trim();
    if (!text) return;
    if (ws?.readyState === 1) {
        ws.send(JSON.stringify({ type: 'message', text }));
        msgInput.value = '';
    }
}

sendBtn.addEventListener('click', sendMessage);
msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage();
});

connect();
