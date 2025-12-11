// ============================================
// DASHBOARD
// ============================================

async function loadDashboard() {
    try {
        const [stats, households, reports, distributions, barangays] = await Promise.all([
            api('/reports/dashboard'),
            api('/households/'),
            api('/damage-reports/'),
            api('/distributions/'),
            api('/reports/barangay-summary')
        ]);

        const totalPersons = households.reduce((sum, h) => sum + h.family_count, 0);
        const totalDamaged = reports.filter(r => r.damage_level === 'Total').length;
        const partialDamaged = reports.filter(r => ['Minor', 'Moderate', 'Severe'].includes(r.damage_level)).length;
        const rate = stats.total_households > 0 ? ((stats.served_households / stats.total_households) * 100).toFixed(1) : 0;

        // Update stat cards
        document.getElementById('totalHouseholds').textContent = stats.total_households;
        document.getElementById('affectedPersons').textContent = totalPersons;
        document.getElementById('totallyDamaged').textContent = totalDamaged;
        document.getElementById('partiallyDamaged').textContent = partialDamaged;
        document.getElementById('servedHouseholds').textContent = stats.served_households;
        document.getElementById('awaitingAid').textContent = stats.unserved_households;
        document.getElementById('totalDistributions').textContent = stats.total_distributions;
        document.getElementById('distributionRate').textContent = rate + '%';

        // Awaiting aid alert
        const unservedHouseholds = households.filter(h => h.status === 'unserved');
        document.getElementById('awaitingCount').textContent = unservedHouseholds.length;
        
        document.getElementById('awaitingList').innerHTML = unservedHouseholds.slice(0, 5).map(h => `
            <div class="awaiting-item">
                <span class="dot"></span>
                <span class="name">${h.household_head} Family</span>
                <span class="location">- ${h.barangay_location}</span>
            </div>
        `).join('');

        // Barangay coverage
        document.getElementById('barangayCoverage').innerHTML = barangays.map(b => {
            const coverage = b.total_households > 0 ? Math.round((b.served / b.total_households) * 100) : 0;
            return `
                <div class="barangay-item">
                    <div class="barangay-header">
                        <span class="barangay-name">${b.barangay}</span>
                        <span class="barangay-count">${b.total_households} households</span>
                    </div>
                    <div class="barangay-stats">
                        <span>Served: <strong>${b.served}</strong></span>
                        <span>Pending: <strong>${b.unserved}</strong></span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${coverage}%"></div>
                    </div>
                    <div class="coverage-percent">
                        <span>Coverage</span>
                        <span>${coverage}%</span>
                    </div>
                </div>
            `;
        }).join('');

        // Recent activity
        let activities = [];
        distributions.slice(0, 2).forEach(d => {
            const hh = households.find(h => h.household_id === d.household_id);
            activities.push({
                type: 'distribution',
                title: `Aid to ${hh ? hh.household_head : 'Unknown'} Family`,
                subtitle: `AID${String(d.distribution_id).padStart(3, '0')}`,
                date: new Date(d.distribution_date)
            });
        });
        reports.slice(0, 2).forEach(r => {
            const hh = households.find(h => h.household_id === r.household_id);
            activities.push({
                type: 'assessment',
                title: `${hh ? hh.household_head : 'Unknown'} assessed`,
                subtitle: `${r.damage_level} damage`,
                date: new Date(r.report_date)
            });
        });
        
        activities.sort((a, b) => b.date - a.date);
        
        document.getElementById('recentActivity').innerHTML = activities.slice(0, 4).map(a => `
            <div class="activity-item">
                <div class="activity-icon ${a.type}">${a.type === 'distribution' ? '📦' : '📋'}</div>
                <div class="activity-content">
                    <div class="activity-title">${a.title}</div>
                    <div class="activity-subtitle">${a.subtitle}</div>
                    <div class="activity-time">${a.date.toLocaleDateString()}</div>
                </div>
            </div>
        `).join('') || '<p style="color:var(--gray-500);">No recent activity</p>';

    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}
