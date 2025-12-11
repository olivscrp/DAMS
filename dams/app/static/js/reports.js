// ============================================
// REPORTS & ANALYTICS
// ============================================

async function loadDamageReports() {
    try {
        const [households, reports, distributions, items, barangays, distSummary] = await Promise.all([
            api('/households/'),
            api('/damage-reports/'),
            api('/distributions/'),
            api('/relief-items/'),
            api('/reports/barangay-summary'),
            api('/distributions/summary')
        ]);

        const totalHH = households.length;
        const totalPersons = households.reduce((s, h) => s + h.family_count, 0);
        const totalDmg = reports.filter(r => r.damage_level === 'Total').length;
        const partialDmg = reports.filter(r => r.damage_level !== 'Total').length;
        const served = households.filter(h => h.status === 'served').length;
        const unserved = households.filter(h => h.status === 'unserved').length;

        // Executive Summary
        document.getElementById('rptTotalHouseholds').textContent = totalHH;
        document.getElementById('rptAffectedPersons').textContent = totalPersons;
        document.getElementById('rptTotallyDamaged').textContent = totalDmg;
        document.getElementById('rptAidDistributed').textContent = distributions.length;

        // Damage Assessment
        document.getElementById('rptTotalDmg').textContent = totalDmg;
        document.getElementById('rptTotalDmgPct').textContent = totalHH > 0 ? `${((totalDmg/totalHH)*100).toFixed(1)}%` : '0%';
        document.getElementById('rptPartialDmg').textContent = partialDmg;
        document.getElementById('rptPartialDmgPct').textContent = totalHH > 0 ? `${((partialDmg/totalHH)*100).toFixed(1)}%` : '0%';
        const noDmg = Math.max(0, totalHH - totalDmg - partialDmg);
        document.getElementById('rptNoDmg').textContent = noDmg;
        document.getElementById('rptNoDmgPct').textContent = totalHH > 0 ? `${((noDmg/totalHH)*100).toFixed(1)}%` : '0%';

        // Aid Distribution
        document.getElementById('rptServed').textContent = served;
        document.getElementById('rptServedPct').textContent = totalHH > 0 ? `${((served/totalHH)*100).toFixed(1)}%` : '0%';
        document.getElementById('rptAwaiting').textContent = unserved;
        document.getElementById('rptTotalDist').textContent = distributions.length;

        // Inventory
        let invTotal = 0, invDist = 0;
        items.forEach(i => {
            const d = distSummary.find(ds => ds.item_id === i.item_id);
            const dist = d ? d.distributed_quantity : 0;
            invTotal += i.stock_quantity + dist;
            invDist += dist;
        });
        document.getElementById('rptInvTotal').textContent = invTotal.toLocaleString();
        document.getElementById('rptInvTypes').textContent = `${items.length} types`;
        document.getElementById('rptInvAvail').textContent = (invTotal - invDist).toLocaleString();
        document.getElementById('rptInvDist').textContent = invDist.toLocaleString();

        // Render charts
        renderDamageStatusChart(totalDmg, partialDmg, noDmg);
        renderAidStatusChart(served, unserved);
        renderBarangayChart(barangays, 'barangayChart', ['blue', 'teal', 'orange']);
        renderBarangayChart(barangays.map(b => ({...b, total_households: 0})), 'aidByBarangayChart', ['teal', 'orange']);
        renderDamageByBarangay(households, reports, barangays);
        renderInventoryChart(items, distSummary);
        renderStockTable(items, distSummary);
        renderRecentDist(households, items, distributions);

    } catch (error) { console.error('Error:', error); }
}

function renderDamageStatusChart(total, partial, none) {
    const container = document.getElementById('damageStatusChart');
    if (!container) return;
    const sum = total + partial + none;
    if (sum === 0) {
        container.innerHTML = '<p style="color:var(--gray-500);text-align:center;">No data</p>';
        return;
    }
    container.innerHTML = `
        <div class="pie-chart-simple">
            <div class="pie-item"><span class="pie-color red"></span> Total: ${total} (${((total/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color orange"></span> Partial: ${partial} (${((partial/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color green"></span> None: ${none} (${((none/sum)*100).toFixed(0)}%)</div>
        </div>
    `;
}

function renderAidStatusChart(served, unserved) {
    const container = document.getElementById('aidStatusChart');
    if (!container) return;
    const sum = served + unserved;
    if (sum === 0) {
        container.innerHTML = '<p style="color:var(--gray-500);text-align:center;">No data</p>';
        return;
    }
    container.innerHTML = `
        <div class="pie-chart-simple">
            <div class="pie-item"><span class="pie-color teal"></span> Served: ${served} (${((served/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color orange"></span> Awaiting: ${unserved} (${((unserved/sum)*100).toFixed(0)}%)</div>
        </div>
    `;
}

function renderBarangayChart(data, containerId, colors) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const maxVal = Math.max(...data.map(b => b.total_households || b.served + b.unserved), 1);
    container.innerHTML = data.map(b => `
        <div class="bar-group">
            <div class="bar-group-bars">
                ${b.total_households ? `<div class="bar ${colors[0]}" style="height:${(b.total_households/maxVal)*120}px"></div>` : ''}
                <div class="bar ${colors[1]}" style="height:${(b.served/maxVal)*120}px"></div>
                <div class="bar ${colors[2]}" style="height:${(b.unserved/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${b.barangay}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderDamageByBarangay(households, reports, barangays) {
    const container = document.getElementById('damageByBarangayChart');
    if (!container) return;
    const data = barangays.map(b => {
        const hhIds = households.filter(h => h.barangay_location === b.barangay).map(h => h.household_id);
        return {
            barangay: b.barangay,
            total: reports.filter(r => hhIds.includes(r.household_id) && r.damage_level === 'Total').length,
            partial: reports.filter(r => hhIds.includes(r.household_id) && r.damage_level !== 'Total').length
        };
    });
    const maxVal = Math.max(...data.map(d => d.total + d.partial), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar red" style="height:${(d.total/maxVal)*120}px"></div>
                <div class="bar orange" style="height:${(d.partial/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${d.barangay}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderInventoryChart(items, distSummary) {
    const container = document.getElementById('inventoryCategoryChart');
    if (!container) return;
    const categories = [...new Set(items.map(i => i.category_name || 'Unknown'))];
    const data = categories.map(cat => {
        const catItems = items.filter(i => (i.category_name || 'Unknown') === cat);
        let avail = 0, dist = 0;
        catItems.forEach(i => {
            const d = distSummary.find(ds => ds.item_id === i.item_id);
            dist += d ? d.distributed_quantity : 0;
            avail += i.stock_quantity;
        });
        return { category: cat, avail, dist };
    });
    const maxVal = Math.max(...data.map(d => d.avail + d.dist), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar teal" style="height:${(d.avail/maxVal)*120}px"></div>
                <div class="bar orange" style="height:${(d.dist/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${d.category}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderStockTable(items, distSummary) {
    const table = document.getElementById('rptStockTable');
    if (!table) return;
    table.innerHTML = items.map(i => {
        const d = distSummary.find(ds => ds.item_id === i.item_id);
        const dist = d ? d.distributed_quantity : 0;
        return `<tr><td>${i.item_name}</td><td>${i.category_name || 'Unknown'}</td><td>${i.stock_quantity + dist}</td><td>${i.stock_quantity}</td><td>${dist}</td></tr>`;
    }).join('');
}

function renderRecentDist(households, items, distributions) {
    const container = document.getElementById('recentDistList');
    if (!container) return;
    const grouped = {};
    distributions.slice(-10).forEach(d => {
        if (!grouped[d.household_id]) grouped[d.household_id] = [];
        grouped[d.household_id].push(d);
    });
    container.innerHTML = Object.entries(grouped).slice(0, 5).map(([hhId, dists]) => {
        const hh = households.find(h => h.household_id === parseInt(hhId));
        const itemsStr = dists.map(d => {
            const item = items.find(i => i.item_id === d.item_id);
            return `${item ? item.item_name : 'Item'} (${d.quantity})`;
        }).join(', ');
        return `
            <div class="recent-dist-item">
                <div class="recent-dist-header">
                    <span class="recent-dist-family">${hh ? hh.household_head : 'Unknown'}</span>
                    <span class="recent-dist-date">${new Date(dists[0].distribution_date).toLocaleDateString()}</span>
                </div>
                <div class="recent-dist-items">${itemsStr}</div>
            </div>
        `;
    }).join('') || '<p>No recent distributions</p>';
}

function showReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.report-tab-content').forEach(c => c.classList.remove('active'));
    const idx = ['executive','damage','aid','inventory'].indexOf(tab);
    document.querySelectorAll('.report-tab')[idx]?.classList.add('active');
    document.getElementById(tab + 'Tab')?.classList.add('active');
}

async function exportReport() {
    // Get current active tab to determine which data to export
    const activeTab = document.querySelector('.report-tab-content.active');
    let endpoint = '/reports/export/households'; // default
    let filename = 'households.csv';
    
    if (activeTab) {
        const tabId = activeTab.id;
        if (tabId === 'damageTab') {
            endpoint = '/reports/export/damage-reports';
            filename = 'damage_reports.csv';
        } else if (tabId === 'aidTab') {
            endpoint = '/reports/export/distributions';
            filename = 'distributions.csv';
        } else if (tabId === 'inventoryTab') {
            endpoint = '/reports/export/inventory';
            filename = 'inventory.csv';
        }
    }
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Export failed');
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
    } catch (error) {
        alert('Export failed: ' + error.message);
    }
}

document.getElementById('damageForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.household_id = parseInt(data.household_id);
    try {
        await api(editingId ? `/damage-reports/${editingId}` : '/damage-reports/', editingId ? 'PUT' : 'POST', data);
        closeModal('damageModal');
        e.target.reset();
        editingId = null;
        loadDamageReports();
        loadDashboard();
    } catch (error) { alert('Error: ' + error.message); }
});
