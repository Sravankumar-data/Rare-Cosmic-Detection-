// AUTH GUARD: Redirect to login if not authenticated
if (!localStorage.getItem('isAuthenticated')) {
    window.location.href = 'login.html';
}

import { renderDashboard } from './modules/dashboard_view.js';
import { renderPipeline } from './modules/pipeline_core.js';
import { renderDatasets } from './modules/dataset_view.js';
import { renderProfile } from './modules/profile_view.js';
import { GlobeView } from './modules/globe_view.js';
import { ChatWidget } from './modules/chat_widget.js';

// Central State Store
export const store = {
    stars: [],
    predictions: [],
    datasets: {},
    pipeline: {},
    user: {},

    async fetchAll() {
        // Base URL for API (assuming backend runs on 8000)
        const API_BASE_URL = 'http://localhost:8000';

        try {
            // OPTIMIZATION: Use allSettled so one failure doesn't break the entire dashboard
            const results = await Promise.allSettled([
                fetch(`${API_BASE_URL}/api/stars`),
                fetch(`${API_BASE_URL}/api/predictions/upcoming`),
                fetch(`${API_BASE_URL}/api/datasets/status`),
                fetch(`${API_BASE_URL}/api/pipeline/status`),
                fetch(`${API_BASE_URL}/api/user/stats`),
                fetch(`${API_BASE_URL}/api/solar/flux`)
            ]);

            const [starsRes, predsRes, dataRes, pipeRes, userRes, solarRes] = results;

            // Helper to get JSON if fulfilled
            const getJson = async (res) => (res.status === 'fulfilled' && res.value.ok) ? await res.value.json() : null;

            // 0. Datasets (Prioritized for Pipeline View)
            if (dataRes.status === 'fulfilled' && dataRes.value.ok) {
                this.datasets = await dataRes.value.json();
            } else {
                console.warn('App.js: Dataset fetch failed', dataRes);
            }

            // 1. Stars
            if (starsRes.status === 'fulfilled' && starsRes.value.ok) {
                this.stars = (await starsRes.value.json()).stars;
            }

            // 2. Predictions
            if (predsRes.status === 'fulfilled' && predsRes.value.ok) {
                const predData = await predsRes.value.json();
                this.predictions = predData;
                updatePredictionsUI(this.predictions);
            }

            // 3. Solar Data (Safe-guarded)
            if (solarRes.status === 'fulfilled' && solarRes.value.ok) {
                try {
                    const solarData = await solarRes.value.json();
                    // Check if backend returned an error object wrapped in array
                    if (solarData.length === 1 && solarData[0].error) {
                        console.error("Backend reported solar error:", solarData[0].error);
                        const readout = document.getElementById('solar-readout');
                        if (readout) {
                            readout.innerText = `API ERROR: ${solarData[0].error}`;
                            readout.style.color = '#ef4444';
                        }
                    } else {
                        updateSolarChart(solarData);
                    }
                } catch (jsonErr) {
                    console.error("Solar API JSON parse error:", jsonErr);
                }
            } else {
                // Specific Solar Fetch Failure
                console.warn("Solar API fetch failed individually.");
                const readout = document.getElementById('solar-readout');
                if (readout) {
                    readout.innerText = "CONNECTION LOSS (Solar API)";
                    readout.style.color = '#ef4444';
                }
            }

            if (pipeRes.status === 'fulfilled' && pipeRes.value.ok) this.pipeline = await pipeRes.value.json();
            if (userRes.status === 'fulfilled' && userRes.value.ok) this.user = await userRes.value.json();

            console.log('State updated individually via allSettled');
        } catch (e) {
            console.error('Critical Failure in fetchAll wrapper:', e);
        }
    }
};

function updatePredictionsUI(predictions) {
    // Find the Upcoming Predictions list container
    const container = document.getElementById('upcoming-predictions-list');

    if (!container) return;

    // Clear existing items (keeping the header)
    const existingItems = container.querySelectorAll('.prediction-item');
    existingItems.forEach(item => item.remove());

    // Add new items
    predictions.forEach(pred => {
        const item = document.createElement('div');
        // Add classes based on type/probability
        let extraClass = '';
        if (pred.type === 'critical' || pred.probability > 0.8) extraClass = 'critical';
        else if (pred.probability < 0.3) extraClass = 'dimmed';

        item.className = `prediction-item ${extraClass}`;

        item.innerHTML = `
            <div class="pred-row">
                <span class="pred-label">Event:</span>
                <span class="pred-timer">${pred.countdown || 'Live'}</span>
            </div>
            <div class="pred-row">
                <span class="pred-value">${pred.event}</span>
                <span class="pred-prob ${pred.probability > 0.8 ? 'success' : ''}">${(pred.probability * 100).toFixed(0)}%</span>
            </div>
        `;
        container.appendChild(item);
    });
}

// Initialize Globe View immediately
new GlobeView('globe-container');

// removed duplicate solar chart init

// Initial Data Load
(async () => {
    await store.fetchAll();
})();

// Poll for updates every 30 seconds
setInterval(async () => {
    await store.fetchAll();
}, 2000);

let solarChartInstance = null;

function updateSolarChart(rawData) {
    // 1. Validate Data
    if (!Array.isArray(rawData)) {
        console.warn("Solar API: Received invalid data format.");
        updateSolarStatus("API ERROR: Invalid Data structure", "#ef4444");
        return;
    }

    // 2. Filter for X-ray Flux (Long Channel: 0.1-0.8nm)
    // Robust filter: check for substring or trimmed match to avoid "0.1-0.8nm " issues
    let validData = rawData.filter(d => d.energy && d.energy.trim().includes("0.1-0.8"));

    // Fallback: If no long channel, try short channel or anything else to ensure signal
    if (validData.length === 0 && rawData.length > 0) {
        console.warn("Solar API: Preferred channel 0.1-0.8nm not found. Using all available data.");
        validData = rawData;
    }

    // 3. Handle Empty
    if (validData.length === 0) {
        console.warn("Solar API: No valid data points found.");
        updateSolarStatus("NO SIGNAL (Empty Feed)", "#ef4444");
        return;
    }

    // 4. Update Readout with latest value
    const latestPoint = validData[validData.length - 1];
    const latestFlux = latestPoint.flux;
    updateSolarStatus(`LIVE FLUX: ${latestFlux.toExponential(2)} W/m²`, "#8b5cf6");

    // 5. Prepare Chart Data (Time Series)
    // Show last 30 points to keep the graph legible
    const recentData = validData.slice(-30);

    const labels = recentData.map(d => {
        // Parse UTC time tag "2023-10-27T10:00:00Z"
        const date = new Date(d.time_tag);
        // Show local time or UTC as preferred. Using local for dashboard readability.
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    });

    const values = recentData.map(d => d.flux);

    // 6. Render Chart
    const ctx = document.getElementById('solarChart');
    if (!ctx) return;

    if (solarChartInstance) {
        solarChartInstance.data.labels = labels;
        solarChartInstance.data.datasets[0].data = values;
        solarChartInstance.update();
    } else {
        solarChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'X-Ray Flux (W/m²)',
                    data: values,
                    borderColor: '#8b5cf6',
                    backgroundColor: 'rgba(139, 92, 246, 0.1)',
                    borderWidth: 2,
                    tension: 0.4,
                    pointRadius: 3,
                    pointBackgroundColor: '#8b5cf6',
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 1000,
                    easing: 'easeOutQuart'
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: (ctx) => `Flux: ${ctx.raw.toExponential(2)} W/m²`
                        }
                    }
                },
                scales: {
                    x: {
                        display: true,
                        grid: { display: false, color: 'rgba(255,255,255,0.05)' },
                        ticks: {
                            color: '#64748b',
                            font: { family: "'JetBrains Mono', monospace", size: 9 },
                            maxRotation: 0,
                            maxTicksLimit: 5
                        }
                    },
                    y: {
                        display: true,
                        grace: '5%',
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: {
                            color: '#64748b',
                            font: { family: "'JetBrains Mono', monospace", size: 9 },
                            padding: 8,
                            maxTicksLimit: 8, // Force more ticks for "graph look"
                            callback: (val) => val.toExponential(1)
                        }
                    }
                }
            }
        });
    }
}

function updateSolarStatus(msg, color) {
    const readout = document.getElementById('solar-readout');
    if (readout) {
        readout.innerText = msg;
        readout.style.color = color;
    }
}

// Initialize AI Avatar Globally
console.log("App.js: Initializing ChatWidget...");
try {
    new ChatWidget();
    console.log("App.js: ChatWidget initialized.");
} catch (err) {
    console.error("App.js: Failed to init ChatWidget:", err);
}
