
export function renderDashboard(container, store) {
    const predictions = store.predictions || [];

    // Mock data for the chart
    const solarData = [15, 35, 25, 45, 30, 60, 50, 85, 40, 65, 55, 70];
    const labels = ['00', '02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22'];

    container.innerHTML = `
        <div class="dashboard-grid">
            <!-- Main Visualization Panel -->
            <div class="viz-panel glass-panel">
                <div id="globe-container"></div>
                
                <!-- Floating HUD Elements -->
                <div class="hud-element" style="top: 25%; left: 25%;">
                    <div class="hud-icon" style="border-color: #ff0055; color: #ff0055; box-shadow: 0 0 15px rgba(255, 0, 85, 0.3);">☀️</div>
                    <div class="hud-label">Solar Flare Alert</div>
                </div>
                
                <div class="hud-element" style="top: 40%; right: 20%;">
                    <div class="hud-icon" style="border-color: #00f3ff; color: #00f3ff; box-shadow: 0 0 15px rgba(0, 243, 255, 0.3);">⚡</div>
                    <div class="hud-label">Gamma-Ray Burst</div>
                </div>
                
                <div class="hud-element" style="bottom: 30%; left: 20%;">
                    <div class="hud-icon" style="border-color: #ff9f1c; color: #ff9f1c; box-shadow: 0 0 15px rgba(255, 159, 28, 0.3);">☄️</div>
                    <div class="hud-label">Asteroid Pass</div>
                </div>
                
                <!-- Orbit Lines -->
                <div class="orbit-ring ring-1"></div>
                <div class="orbit-ring ring-2"></div>
                <div class="orbit-ring ring-3"></div>
                
                <!-- Bottom Controls -->
                <div class="viz-controls">
                    <div class="control-btn active">🌐</div>
                    <div class="control-btn">👁️</div>
                    <div class="control-btn">🎯</div>
                </div>
            </div>

            <!-- Right Panel: Widgets -->
            <div class="widgets-panel">
                <!-- Upcoming Predictions -->
                <div class="widget-card glass-panel">
                    <div class="widget-header">
                        <span class="widget-title">UPCOMING PREDICTIONS</span>
                    </div>
                    <div class="prediction-list">
                        <!-- Item 1 -->
                        <div class="pred-item active">
                            <div class="pred-row">
                                <span class="pred-label">Event:</span>
                                <span class="pred-countdown">Countdown 01:53:33</span>
                            </div>
                            <div class="pred-value">Supernova SN2024</div>
                            <div class="progress-bar"><div class="fill" style="width: 85%"></div></div>
                        </div>
                        
                        <!-- Item 2 -->
                        <div class="pred-item">
                            <div class="pred-row">
                                <span class="pred-label">Event:</span>
                                <span class="pred-prob text-green">Probability 90</span>
                            </div>
                            <div class="pred-value">Gamma-Ray Burst</div>
                        </div>
                        
                        <!-- Item 3 -->
                        <div class="pred-item">
                            <div class="pred-row">
                                <span class="pred-label">Event:</span>
                                <span class="pred-prob text-muted">Probability 45</span>
                            </div>
                            <div class="pred-value">Asteroid 2024-X1</div>
                        </div>
                    </div>
                </div>

                <!-- Solar Activity Forecast -->
                <div class="widget-card glass-panel">
                    <div class="widget-header">
                        <span class="widget-title">SOLAR ACTIVITY FORECAST</span>
                    </div>
                    <div class="chart-container">
                        <canvas id="solarChart"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Initialize Three.js Globe
    initGlobe(store.stars);

    // Initialize Chart.js
    initChart(labels, solarData);
}

function initChart(labels, data) {
    const ctx = document.getElementById('solarChart').getContext('2d');

    // Refined Gradient: Purple to Transparent
    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(188, 19, 254, 0.4)'); // Vibrant purple at top
    gradient.addColorStop(0.5, 'rgba(188, 19, 254, 0.1)'); // Fades out
    gradient.addColorStop(1, 'rgba(188, 19, 254, 0.0)'); // Transparent at bottom

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Activity',
                data: data,
                borderColor: '#bc13fe', // Neon Purple Line
                backgroundColor: gradient,
                borderWidth: 2,
                tension: 0.4, // Smooth curves
                pointRadius: 0,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#64748b', font: { size: 10, family: "'JetBrains Mono'" } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.03)' },
                    ticks: { color: '#64748b', font: { size: 10, family: "'JetBrains Mono'" }, stepSize: 25 },
                    beginAtZero: true,
                    max: 100
                }
            }
        }
    });
}

function initGlobe(starsData) {
    const container = document.getElementById('globe-container');
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.z = 13;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Globe
    const geometry = new THREE.SphereGeometry(4.2, 64, 64);

    // Shader material for holographic effect
    const material = new THREE.ShaderMaterial({
        uniforms: {
            color: { value: new THREE.Color(0x2d5bff) },
            viewVector: { value: camera.position }
        },
        vertexShader: `
            uniform vec3 viewVector;
            varying float intensity;
            void main() {
                vec3 vNormal = normalize(normalMatrix * normal);
                vec3 vNormel = normalize(normalMatrix * viewVector);
                intensity = pow(0.6 - dot(vNormal, vNormel), 3.0);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color;
            varying float intensity;
            void main() {
                vec3 glow = color * intensity;
                gl_FragColor = vec4(glow, 1.0);
            }
        `,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        transparent: true
    });

    const globe = new THREE.Mesh(geometry, material);
    scene.add(globe);

    // Dotted Wireframe
    const wireframeGeo = new THREE.WireframeGeometry(geometry);
    const wireframeMat = new THREE.LineBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.15 });
    const wireframe = new THREE.LineSegments(wireframeGeo, wireframeMat);
    globe.add(wireframe);

    // Particles/Stars
    const particlesGeo = new THREE.BufferGeometry();
    const particleCount = 2000;
    const posArray = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 35;
    }

    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particlesMat = new THREE.PointsMaterial({
        size: 0.04,
        color: 0x88ccff,
        transparent: true,
        opacity: 0.5
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);

    // Animation Loop
    const animate = () => {
        requestAnimationFrame(animate);
        globe.rotation.y += 0.0015;
        particles.rotation.y -= 0.0003;
        renderer.render(scene, camera);
    };

    animate();

    // Handle Resize
    const resizeObserver = new ResizeObserver(() => {
        if (container.clientWidth > 0 && container.clientHeight > 0) {
            camera.aspect = container.clientWidth / container.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(container.clientWidth, container.clientHeight);
        }
    });
    resizeObserver.observe(container);
}

// Add specific styles for this view
const style = document.createElement('style');
style.textContent = `
    .dashboard-grid {
        display: grid;
        grid-template-columns: 1fr 360px;
        gap: 24px;
        height: 100%;
    }

    .viz-panel {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at center, rgba(59, 130, 246, 0.1) 0%, transparent 70%);
    }
    
    #globe-container {
        width: 100%;
        height: 100%;
        position: absolute;
        top: 0;
        left: 0;
        z-index: 1;
    }

    .widgets-panel {
        display: flex;
        flex-direction: column;
        gap: 20px;
        min-width: 0; /* Prevent flex overflow */
    }

    .widget-card {
        background: rgba(255, 255, 255, 0.03);
        border-radius: 12px;
        padding: 16px;
        border: 1px solid rgba(255, 255, 255, 0.05);
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex: 1;
        min-height: 0;
        position: relative;
        overflow: hidden;
    }
    
    .widget-card:first-child {
        flex: 0 0 auto;
    }
    
    .widget-card:last-child {
        flex: 1;
        min-height: 200px;
    }

    .widget-header {
        border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        padding-bottom: 12px;
        margin-bottom: 4px;
    }

    .widget-title {
        font-size: 1rem;
        font-weight: 600;
        color: #94a3b8;
        display: flex;
        align-items: center;
        gap: 8px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .prediction-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
        padding-right: 4px;
    }

    .pred-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px;
        background: rgba(255, 255, 255, 0.03);
        border-radius: 8px;
        transition: all 0.2s;
        border: 1px solid transparent;
    }

    .pred-item:hover {
        background: rgba(255, 255, 255, 0.08);
        transform: translateX(2px);
    }

    .pred-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .pred-name {
        font-weight: 500;
        color: #e2e8f0;
        font-size: 0.95rem;
    }

    .pred-date {
        font-size: 0.8rem;
        color: #64748b;
    }

    .pred-prob {
        font-weight: 600;
        color: #00f3ff;
        font-size: 1rem;
        text-shadow: 0 0 10px rgba(0, 243, 255, 0.4);
    }

    .chart-container {
        flex: 1;
        min-height: 0;
        position: relative;
    }

    /* HUD Elements */
    .hud-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
        padding: 20px;
    }

    .hud-top-left {
        position: absolute;
        top: 20px;
        left: 20px;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .hud-element {
        background: rgba(10, 10, 30, 0.8);
        padding: 8px 12px;
        border-radius: 4px;
        border-left: 2px solid #00f3ff;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.85rem;
        color: #00f3ff;
        backdrop-filter: blur(4px);
        box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
    }

    .hud-bottom-right {
        position: absolute;
        bottom: 20px;
        right: 20px;
        text-align: right;
    }

    .viz-controls {
        position: absolute;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 16px;
        pointer-events: auto;
    }

    .hud-icon {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s;
        font-size: 1.2rem;
    }

    .hud-icon:nth-child(1) { color: #ef4444; box-shadow: 0 0 10px rgba(239, 68, 68, 0.4); border-color: rgba(239, 68, 68, 0.5); }
    .hud-icon:nth-child(2) { color: #eab308; box-shadow: 0 0 10px rgba(234, 179, 8, 0.4); border-color: rgba(234, 179, 8, 0.5); }
    .hud-icon:nth-child(3) { color: #22c55e; box-shadow: 0 0 10px rgba(34, 197, 94, 0.4); border-color: rgba(34, 197, 94, 0.5); }

    .hud-icon:hover {
        transform: scale(1.1);
        background: rgba(255, 255, 255, 0.1);
    }

    /* Orbit Rings */
    .orbit-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 50%;
        pointer-events: none;
    }

    .orbit-ring.ring-1 { width: 60%; height: 60%; border-color: rgba(0, 243, 255, 0.1); animation: spin 20s linear infinite; }
    .orbit-ring.ring-2 { width: 80%; height: 80%; border-color: rgba(217, 70, 239, 0.1); animation: spin-rev 30s linear infinite; }
    .orbit-ring.ring-3 { width: 45%; height: 45%; border-color: rgba(255, 255, 255, 0.05); border-style: dashed; animation: spin 40s linear infinite; }

    @keyframes spin { from { transform: translate(-50%, -50%) rotate(0deg); } to { transform: translate(-50%, -50%) rotate(360deg); } }
    @keyframes spin-rev { from { transform: translate(-50%, -50%) rotate(360deg); } to { transform: translate(-50%, -50%) rotate(0deg); } }
`;
document.head.appendChild(style);
