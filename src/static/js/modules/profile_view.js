
export function renderProfile(container, store) {
    const user = store.user || {
        name: 'Unknown User',
        rank: 'Guest',
        clearance: 'None',
        joined: 'N/A',
        tasks_completed: 0,
        projects_contributed: 0,
        recent_activity: []
    };

    container.innerHTML = `
        <div class="profile-container">
            <div class="section-header">
                <h2 class="section-title">Cosmic Oracle: User Profile</h2>
            </div>

            <div class="grid-2">
                <!-- Left Column: Profile Card -->
                <div class="glass-panel profile-card-main">
                    <div class="profile-hex">
                        <div class="hex-inner">
                            <div class="profile-avatar-large"></div>
                        </div>
                    </div>
                    
                    <h2 class="profile-name">${user.name}</h2>
                    <div class="profile-role text-cyan">Rank: ${user.rank}</div>
                    <div class="profile-clearance text-muted">Clearance: ${user.clearance}</div>
                    <div class="profile-join text-muted">Joined: ${user.joined}</div>
                    
                    <button class="btn-neon mt-4">Edit Profile</button>
                </div>

                <!-- Right Column: Activity Stats -->
                <div class="activity-column">
                    <div class="glass-panel mb-4">
                        <div class="panel-title mb-3">User Activity</div>
                        
                        <div class="stat-row">
                            <div class="stat-icon">⬢</div>
                            <div class="stat-content">
                                <div class="stat-header">
                                    <span>Tasks Completed</span>
                                    <span class="text-green">${user.tasks_completed}%</span>
                                </div>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: ${user.tasks_completed}%; background: var(--primary-cyan);"></div>
                                </div>
                            </div>
                        </div>

                        <div class="stat-row mt-3">
                            <div class="stat-icon">⬢</div>
                            <div class="stat-content">
                                <div class="stat-header">
                                    <span>Projects Contributed</span>
                                    <span class="text-purple">${user.projects_contributed}</span>
                                </div>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: ${(user.projects_contributed / 20) * 100}%; background: var(--primary-purple);"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="glass-panel">
                        <div class="panel-title mb-3">Recent Activity</div>
                        <div class="activity-list">
                            ${user.recent_activity.map(act => `
                                <div class="activity-item">
                                    <div class="act-time">${act.action} - ${act.time}</div>
                                </div>
                            `).join('')}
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
    .profile-card-main {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: 40px;
    }

    .profile-hex {
        width: 150px;
        height: 150px;
        margin-bottom: 20px;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .profile-hex::before {
        content: '';
        position: absolute;
        inset: 0;
        background: url("data:image/svg+xml,%3Csvg width='150' height='150' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M50 5 L95 27.5 L95 72.5 L50 95 L5 72.5 L5 27.5 Z' fill='none' stroke='%2300f3ff' stroke-width='2'/%3E%3C/svg%3E") no-repeat center center;
        background-size: contain;
        filter: drop-shadow(0 0 10px var(--primary-cyan));
    }

    .profile-avatar-large {
        width: 100px;
        height: 100px;
        background: linear-gradient(135deg, #2d5bff, #bc13fe);
        border-radius: 50%;
        box-shadow: inset 0 0 20px rgba(0,0,0,0.5);
    }

    .profile-name {
        font-size: 2rem;
        color: var(--primary-cyan);
        text-shadow: 0 0 10px rgba(0, 243, 255, 0.5);
        margin-bottom: 10px;
    }

    .profile-role {
        font-size: 1.1rem;
        margin-bottom: 5px;
    }

    .profile-clearance, .profile-join {
        font-size: 0.9rem;
        margin-bottom: 5px;
    }

    .activity-column {
        display: flex;
        flex-direction: column;
        gap: 20px;
    }

    .stat-row {
        display: flex;
        align-items: center;
        gap: 15px;
        background: rgba(255, 255, 255, 0.02);
        padding: 15px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .stat-icon {
        font-size: 1.5rem;
        color: var(--text-muted);
    }

    .stat-content {
        flex: 1;
    }

    .stat-header {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;
        font-size: 0.9rem;
        color: var(--text-highlight);
    }

    .text-green { color: #00ff88; }

    .activity-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .activity-item {
        background: rgba(45, 91, 255, 0.1);
        padding: 12px;
        border-radius: 6px;
        border-left: 3px solid var(--accent-blue);
        font-size: 0.9rem;
        color: var(--text-highlight);
    }
`;
document.head.appendChild(style);
