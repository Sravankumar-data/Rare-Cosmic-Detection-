export class ChatWidget {
    constructor() {
        this.isOpen = false;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.robot = null;
        this.mixer = null;
        this.clock = new THREE.Clock();
        this.controls = null;
        this.init();
    }

    init() {
        this.createStyles();
        this.createDOM();
        this.initThreeJS();
        this.bindEvents();
    }

    createStyles() {
        const style = document.createElement('style');
        style.innerText = `
            #avatar-orb {
                width: 140px; /* Increased for full body visibility */
                height: 140px;
                background: transparent;
                cursor: grab; /* Indicates interactive 3D */
                z-index: 9999;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            
            #avatar-orb:active {
                cursor: grabbing;
            }

            /* Fixed Position Fallback (if no sidebar) */
            #avatar-orb.fixed-mode {
                position: fixed;
                bottom: 10px;
                right: 10px;
            }

            /* Sidebar Mode */
            #avatar-orb.sidebar-mode {
                margin-top: auto;
                margin-left: -20px; /* Center larger canvas */
                margin-bottom: 20px;
                position: relative;
            }

            #avatar-orb:hover canvas {
                filter: drop-shadow(0 0 15px rgba(0, 217, 255, 0.4));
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
            
            #chat-window.right-aligned {
                right: 30px;
                bottom: 160px;
            }

            #chat-window.left-aligned {
                left: 260px;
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
            .chat-messages::-webkit-scrollbar { width: 5px; }
            .chat-messages::-webkit-scrollbar-thumb { background: #0056b3; border-radius: 5px; }
        `;
        document.head.appendChild(style);
    }

    createDOM() {
        const orb = document.createElement('div');
        orb.id = 'avatar-orb';
        orb.title = "Drag to Rotate | Click to Chat";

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

        const sidebar = document.querySelector('.sidebar-box') || document.querySelector('.nav-menu');

        if (sidebar) {
            orb.classList.add('sidebar-mode');
            sidebar.appendChild(orb);
            chatWindowEl.classList.add('left-aligned');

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

        this.orb = orb;
        this.chatWindow = chatWindowEl;
        this.input = document.getElementById('chat-input');
        this.sendBtn = document.getElementById('chat-send');
        this.messages = document.getElementById('chat-messages');
        this.closeBtn = chatWindowEl.querySelector('.chat-close');
    }

    initThreeJS() {
        if (!window.THREE || !window.THREE.GLTFLoader) {
            console.error("Three.js or GLTFLoader missing. Fallback to Emoji.");
            this.orb.innerHTML = '🤖';
            return;
        }

        this.scene = new THREE.Scene();

        // FULL BODY CAMERA SETTINGS
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        this.camera.position.set(0, 2, 7); // Zoomed out (Z=7)

        this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        this.renderer.setSize(140, 140);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.orb.appendChild(this.renderer.domElement);

        // OrbitControls for interaction
        if (window.THREE.OrbitControls) {
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.enableZoom = false;
            this.controls.enablePan = false;
            this.controls.minPolarAngle = Math.PI / 3;
            this.controls.maxPolarAngle = Math.PI / 1.5;
            this.controls.target.set(0, 1.5, 0);
            this.controls.update();
        }

        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
        hemiLight.position.set(0, 20, 0);
        this.scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0x00d9ff, 2);
        dirLight.position.set(3, 10, 10);
        this.scene.add(dirLight);

        const loader = new THREE.GLTFLoader();
        loader.load('solar_sys/res/RobotExpressive.glb', (gltf) => {
            this.robot = gltf.scene;
            this.scene.add(this.robot);

            // Positioning for Full Body
            this.robot.position.set(0, -2.5, 0); // Lowered legs
            this.robot.scale.set(0.65, 0.65, 0.65); // Scaled down

            this.mixer = new THREE.AnimationMixer(this.robot);
            const clips = gltf.animations;

            // Play idle animation
            const clip = THREE.AnimationClip.findByName(clips, 'Idle') || clips[0];
            if (clip) {
                const action = this.mixer.clipAction(clip);
                action.play();
            }

            this.animate();

        }, undefined, (error) => {
            console.error('An error occurred loading the robot:', error);
            this.orb.innerHTML = '🤖';
        });
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const delta = this.clock.getDelta();
        if (this.mixer) this.mixer.update(delta);
        if (this.controls) this.controls.update();
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }

    bindEvents() {
        // We use renderer (canvas) as primary click target, but event propagates to orb div.
        // OrbitControls might capture dragging, so 'click' usually still fires on mouseup if no move.
        // We can add a fallback double-click or specific button?
        // Actually, let's keep it simple: click on wrapper 'orb' toggles chat. Or separate button?
        // OrbitControls consumes standard mouse events.

        // Let's add a small overlapping "Chat" button if controls block it?
        // No, standard orbit usually allows clicking through if not dragging.

        // Simple listener
        this.orb.addEventListener('click', (e) => {
            // Only toggle if not dragging? 
            // Minimal conflict for now.
            this.toggleChat();
        });

        this.closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleChat();
        });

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

        this.addMessage(text, 'user');
        this.input.value = '';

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
            this.messages.removeChild(loadingDiv);
            this.addMessage(data.response, 'ai');
        } catch (e) {
            this.messages.removeChild(loadingDiv);
            this.addMessage("Connection Error: Uplink failed.", 'ai');
            console.error(e);
        }
    }
}
