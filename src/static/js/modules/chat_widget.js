export class ChatWidget {
    constructor() {
        this.isOpen = false;
        this.init();
    }

    init() {
        this.createStyles();
        this.createDOM();
        this.bindEvents();
    }

    createStyles() {
        const style = document.createElement('style');
        style.innerText = `
            #avatar-orb {
                width: 50px;
                height: 50px;
                background: radial-gradient(circle at 30% 30%, #00d9ff, #0056b3);
                border-radius: 50%;
                box-shadow: 0 0 15px rgba(0, 217, 255, 0.6);
                cursor: pointer;
                transition: transform 0.3s, box-shadow 0.3s;
                z-index: 9999;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
                animation: float 3s ease-in-out infinite;
            }

            /* Fixed Position Fallback (if no sidebar) */
            #avatar-orb.fixed-mode {
                position: fixed;
                bottom: 30px;
                right: 30px;
                width: 60px;
                height: 60px;
                font-size: 30px;
            }

            /* Sidebar Mode */
            #avatar-orb.sidebar-mode {
                margin-top: auto; /* Push to bottom of flex container */
                margin-left: 10px; /* Slight indent */
                margin-bottom: 10px;
                position: relative;
            }

            #avatar-orb:hover {
                transform: scale(1.1);
                box-shadow: 0 0 25px rgba(0, 217, 255, 0.9);
            }

            @keyframes float {
                0%, 100% { transform: translateY(0); }
                50% { transform: translateY(-5px); }
            }

            #chat-window {
                position: fixed;
                bottom: 90px;
                width: 350px;
                height: 500px;
                background: rgba(10, 14, 26, 0.95);
                border: 1px solid #00d9ff;
                border-radius: 12px;
                backdrop-filter: blur(10px);
                display: none;
                flex-direction: column;
                box-shadow: 0 0 30px rgba(0, 0, 0, 0.8);
                z-index: 9999;
                font-family: 'Inter', sans-serif;
            }
            
            /* Right Logic */
            #chat-window.right-aligned {
                right: 30px;
                bottom: 100px;
            }

            /* Left Logic (Sidebar) */
            #chat-window.left-aligned {
                left: 280px; /* Width of sidebar */
                bottom: 40px;
                border-bottom-left-radius: 0;
            }

            .chat-header {
                padding: 15px;
                border-bottom: 1px solid rgba(0, 217, 255, 0.3);
                background: rgba(0, 217, 255, 0.1);
                color: #00d9ff;
                font-weight: 700;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-radius: 12px 12px 0 0;
            }
            
            .chat-close {
                cursor: pointer;
                font-size: 1.2em;
            }

            .chat-messages {
                flex: 1;
                padding: 15px;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            .message {
                max-width: 80%;
                padding: 10px;
                border-radius: 8px;
                font-size: 0.9em;
                line-height: 1.4;
            }

            .message.user {
                align-self: flex-end;
                background: rgba(0, 217, 255, 0.2);
                color: #fff;
                border: 1px solid rgba(0, 217, 255, 0.3);
            }

            .message.ai {
                align-self: flex-start;
                background: rgba(255, 255, 255, 0.05);
                color: #cfd8dc;
                border: 1px solid rgba(255, 255, 255, 0.1);
            }
            
            .chat-input-area {
                padding: 15px;
                border-top: 1px solid rgba(255, 255, 255, 0.1);
                display: flex;
                gap: 10px;
            }
            
            #chat-input {
                flex: 1;
                background: rgba(0, 0, 0, 0.3);
                border: 1px solid rgba(255, 255, 255, 0.2);
                border-radius: 4px;
                padding: 8px;
                color: #fff;
                outline: none;
            }
            
            #chat-send {
                background: #00d9ff;
                border: none;
                border-radius: 4px;
                padding: 8px 15px;
                color: #000;
                font-weight: bold;
                cursor: pointer;
            }

            /* Scrollbar */
            .chat-messages::-webkit-scrollbar { width: 5px; }
            .chat-messages::-webkit-scrollbar-thumb { background: #0056b3; border-radius: 5px; }
        `;
        document.head.appendChild(style);
    }

    createDOM() {
        // Create Orb
        const orb = document.createElement('div');
        orb.id = 'avatar-orb';
        orb.innerHTML = '🤖';
        orb.title = "Ask AI Commander";

        // Create Chat Window Element
        const chatWindowEl = document.createElement('div');
        chatWindowEl.id = 'chat-window';
        chatWindowEl.innerHTML = `
            <div class="chat-header">
                <span>COSMIC ORACLE AI</span>
                <span class="chat-close">×</span>
            </div>
            <div class="chat-messages" id="chat-messages">
                <div class="message ai">Commander online. Systems active. How can I assist you?</div>
            </div>
            <div class="chat-input-area">
                <input type="text" id="chat-input" placeholder="Ask about space or data stats..." autocomplete="off">
                <button id="chat-send">SEND</button>
            </div>
        `;
        document.body.appendChild(chatWindowEl);

        // Logic to place in Sidebar if available
        const sidebar = document.querySelector('.sidebar-box') || document.querySelector('.nav-menu');

        if (sidebar) {
            orb.classList.add('sidebar-mode');
            sidebar.appendChild(orb);
            chatWindowEl.classList.add('left-aligned');

            // Ensure parent is flex for margin-top: auto to work
            // Use global window object
            const computedStyle = window.getComputedStyle(sidebar);
            if (computedStyle.display !== 'flex') {
                sidebar.style.display = 'flex';
                sidebar.style.flexDirection = 'column';
            }
        } else {
            orb.classList.add('fixed-mode');
            document.body.appendChild(orb);
            chatWindowEl.classList.add('right-aligned');
        }

        // Elements
        this.orb = orb;
        this.chatWindow = chatWindowEl;
        this.input = document.getElementById('chat-input');
        this.sendBtn = document.getElementById('chat-send');
        this.messages = document.getElementById('chat-messages');
        this.closeBtn = chatWindowEl.querySelector('.chat-close');
    }

    bindEvents() {
        this.orb.addEventListener('click', () => this.toggleChat());
        this.closeBtn.addEventListener('click', () => this.toggleChat());
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    toggleChat() {
        this.isOpen = !this.isOpen;
        this.chatWindow.style.display = this.isOpen ? 'flex' : 'none';
        if (this.isOpen) this.input.focus();
    }

    addMessage(text, type) {
        const div = document.createElement('div');
        div.className = `message ${type}`;
        div.innerText = text;
        this.messages.appendChild(div);
        this.messages.scrollTop = this.messages.scrollHeight;
    }

    async sendMessage() {
        const text = this.input.value.trim();
        if (!text) return;

        // User Message
        this.addMessage(text, 'user');
        this.input.value = '';

        // Parsing "Loading" state
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'message ai';
        loadingDiv.innerText = 'Processing...';
        this.messages.appendChild(loadingDiv);
        this.messages.scrollTop = this.messages.scrollHeight;

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text })
            });
            const data = await res.json();

            // Remove loading
            this.messages.removeChild(loadingDiv);

            // AI Response
            this.addMessage(data.response, 'ai');

        } catch (e) {
            this.messages.removeChild(loadingDiv);
            this.addMessage("Connection Error: Uplink failed.", 'ai');
            console.error(e);
        }
    }
}
