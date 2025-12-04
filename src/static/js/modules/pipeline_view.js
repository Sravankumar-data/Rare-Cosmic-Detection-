
export function renderPipeline(container, store) {
    const pipeline = store.pipeline || { steps: [], metrics: {} };
    const steps = pipeline.steps || [];
    const metrics = pipeline.metrics || { training_accuracy: 0, system_load: 0 };

    // Generate Steps HTML
    const stepsHtml = steps.map((step, index) => {
        const statusClass = {
            'pending': 'step-pending',
            'running': 'step-running',
            'completed': 'step-completed',
            'ready': 'step-completed'
        }[step.status];

        return `
            <div class="pipeline-step ${statusClass}">
                <div class="step-icon">
                    ${step.status === 'completed' ? '✓' : (index + 1)}
                </div>
                <div class="step-info">
                    <div class="step-name">${step.name}</div>
                    <div class="step-status">${step.status.toUpperCase()}</div>
                </div>
                ${step.status === 'running' ? `
                <div class="step-progress">
                    <div class="progress-bar-mini">
                        <div class="fill" style="width: ${step.progress || 0}%"></div>
                    </div>
                </div>` : ''}
            </div>
            ${index < steps.length - 1 ? '<div class="step-connector"></div>' : ''}
        `;
    }).join('');

    container.innerHTML = `
        <div class="pipeline-container">
            <h2 class="section-title">MLOps Training Pipeline</h2>
            
            <div class="pipeline-grid">
                <!-- Left: Pipeline Flow -->
                <div class="glass-panel flow-panel">
                    <div class="panel-title mb-4">Pipeline Status Flow</div>
                    <div class="pipeline-flow">
                        ${stepsHtml}
                    </div>
                </div>

                <!-- Right: Metrics & Visuals -->
                <div class="metrics-column">
                    <!-- Few-Shot Learning Viz -->
                    <div class="glass-panel viz-panel">
                        <div class="panel-title">Few-Shot Learning Module</div>
                        <div class="fsl-viz">
                            <div class="support-set">
                                <div class="set-label">Support Set (N-Way, K-Shot)</div>
                                <div class="sample-grid">
                                    <div class="sample-img"></div><div class="sample-img"></div>
                                    <div class="sample-img"></div><div class="sample-img"></div>
                                </div>
                            </div>
                            <div class="arrow">➔</div>
                            <div class="meta-learner">
                                <div class="learner-core">ProtoNet</div>
                            </div>
                            <div class="arrow">➔</div>
                            <div class="query-set">
                                <div class="set-label">Query</div>
                                <div class="sample-img query">?</div>
                            </div>
                        </div>
                    </div>

                    <!-- Metrics -->
                    <div class="glass-panel">
                        <div class="panel-title">System Metrics</div>
                        <div class="metrics-grid">
                            <div class="metric-item">
                                <div class="metric-label">Training Accuracy</div>
                                <div class="metric-val text-green">${(metrics.training_accuracy * 100).toFixed(1)}%</div>
                            </div>
                            <div class="metric-item">
                                <div class="metric-label">System Load</div>
                                <div class="metric-val text-cyan">${metrics.system_load}%</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Add specific styles
const style = document.createElement('style');
style.textContent = `
    .pipeline-grid {
        display: grid;
        grid-template-columns: 1fr 1.5fr;
        gap: 24px;
        height: 100%;
    }

    .metrics-column {
        display: flex;
        flex-direction: column;
        gap: 24px;
    }

    .pipeline-flow {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0;
    }

    .pipeline-step {
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 15px;
        border-radius: 8px;
        width: 100%;
        display: flex;
        align-items: center;
        gap: 15px;
        position: relative;
        transition: all 0.3s;
    }

    .pipeline-step.step-completed {
        border-color: var(--primary-cyan);
        box-shadow: 0 0 10px rgba(0, 243, 255, 0.1);
    }

    .pipeline-step.step-running {
        border-color: var(--primary-purple);
        box-shadow: 0 0 10px rgba(188, 19, 254, 0.1);
    }

    .step-icon {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--text-muted);
    }

    .step-completed .step-icon {
        background: var(--primary-cyan);
        color: #000;
    }

    .step-running .step-icon {
        background: var(--primary-purple);
        color: #fff;
        animation: pulse 1.5s infinite;
    }

    .step-info {
        flex: 1;
    }

    .step-name {
        font-weight: 600;
        color: var(--text-highlight);
    }

    .step-status {
        font-size: 0.75rem;
        color: var(--text-muted);
    }

    .step-connector {
        width: 2px;
        height: 30px;
        background: rgba(255, 255, 255, 0.1);
    }

    .step-completed + .step-connector {
        background: var(--primary-cyan);
    }

    .progress-bar-mini {
        height: 4px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 2px;
        margin-top: 8px;
        overflow: hidden;
    }

    .progress-bar-mini .fill {
        height: 100%;
        background: var(--primary-purple);
    }

    /* FSL Viz Styles */
    .fsl-viz {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 15px;
        padding: 20px 0;
    }

    .support-set, .query-set {
        border: 1px dashed rgba(255, 255, 255, 0.2);
        padding: 10px;
        border-radius: 8px;
        text-align: center;
    }

    .set-label {
        font-size: 0.7rem;
        color: var(--text-muted);
        margin-bottom: 8px;
    }

    .sample-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
    }

    .sample-img {
        width: 30px;
        height: 30px;
        background: rgba(0, 243, 255, 0.2);
        border-radius: 4px;
    }

    .sample-img.query {
        width: 40px;
        height: 40px;
        background: rgba(255, 0, 85, 0.2);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--primary-pink);
    }

    .meta-learner {
        width: 80px;
        height: 80px;
        background: rgba(188, 19, 254, 0.1);
        border: 1px solid var(--primary-purple);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 0 15px rgba(188, 19, 254, 0.2);
    }

    .learner-core {
        font-size: 0.7rem;
        color: var(--primary-purple);
        font-weight: bold;
    }

    .arrow {
        color: var(--text-muted);
        font-size: 1.2rem;
    }

    .metrics-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 15px;
    }

    .metric-item {
        background: rgba(0,0,0,0.2);
        padding: 15px;
        border-radius: 8px;
        text-align: center;
    }

    .metric-label {
        font-size: 0.8rem;
        color: var(--text-muted);
        margin-bottom: 5px;
    }

    .metric-val {
        font-size: 1.5rem;
        font-weight: bold;
    }

    @keyframes pulse {
        0% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.1); opacity: 0.8; }
        100% { transform: scale(1); opacity: 1; }
    }
`;
document.head.appendChild(style);
