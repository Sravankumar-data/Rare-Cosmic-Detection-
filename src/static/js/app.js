
import { renderDashboard } from './modules/dashboard_view.js';
import { renderPipeline } from './modules/pipeline_view.js';
import { renderDatasets } from './modules/dataset_view.js';
import { renderProfile } from './modules/profile_view.js';

// Central State Store
export const store = {
    stars: [],
    predictions: [],
    datasets: {},
    pipeline: {},
    user: {},

    async fetchAll() {
        try {
            const [starsRes, predsRes, dataRes, pipeRes, userRes] = await Promise.all([
                fetch('/api/stars'),
                fetch('/api/predictions/upcoming'),
                fetch('/api/datasets/status'),
                fetch('/api/pipeline/status'),
                fetch('/api/user/stats')
            ]);

            if (starsRes.ok) this.stars = (await starsRes.json()).stars;
            if (predsRes.ok) this.predictions = await predsRes.json();
            if (dataRes.ok) this.datasets = await dataRes.json();
            if (pipeRes.ok) this.pipeline = await pipeRes.json();
            if (userRes.ok) this.user = await userRes.json();

            console.log('State updated:', this);
        } catch (e) {
            console.error('Failed to fetch state:', e);
        }
    }
};

// Initial Data Load
await store.fetchAll();

// Initialize Solar Activity Chart
const ctx = document.getElementById('solarChart');
if (ctx) {
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
            datasets: [{
                label: 'Solar Flux',
                data: [20, 50, 40, 70, 50, 80, 60],
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                borderWidth: 2,
                tension: 0.4,
                pointBackgroundColor: '#00f3ff',
                pointRadius: 3,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(2, 4, 10, 0.8)',
                    titleColor: '#cbd5e1',
                    bodyColor: '#fff',
                    borderColor: 'rgba(59, 130, 246, 0.3)',
                    borderWidth: 1
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#64748b', font: { family: "'JetBrains Mono', monospace", size: 10 } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#64748b', font: { family: "'JetBrains Mono', monospace", size: 10 } },
                    beginAtZero: true
                }
            }
        }
    });
}

// Poll for updates every 30 seconds
setInterval(async () => {
    await store.fetchAll();
}, 30000);
