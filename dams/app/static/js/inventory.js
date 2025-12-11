// ============================================
// INVENTORY
// ============================================

async function loadInventory() {
    try {
        const [items, distSummary] = await Promise.all([
            api('/relief-items/'),
            api('/distributions/summary')
        ]);
        
        let totalStock = 0, totalDistributed = 0;
        
        const itemsWithDist = items.map(item => {
            const dist = distSummary.find(d => d.item_id === item.item_id);
            const distributed = dist ? dist.distributed_quantity : 0;
            const originalStock = item.stock_quantity + distributed;
            totalStock += originalStock;
            totalDistributed += distributed;
            return { ...item, distributed, originalStock };
        });
        
        const totalAvailable = totalStock - totalDistributed;
        const availPercent = totalStock > 0 ? ((totalAvailable / totalStock) * 100).toFixed(1) : 0;
        const distPercent = totalStock > 0 ? ((totalDistributed / totalStock) * 100).toFixed(1) : 0;
        
        document.getElementById('invTotalItems').textContent = totalStock.toLocaleString();
        document.getElementById('invItemTypes').textContent = `${items.length} types`;
        document.getElementById('invAvailable').textContent = totalAvailable.toLocaleString();
        document.getElementById('invAvailPercent').textContent = `${availPercent}%`;
        document.getElementById('invDistributed').textContent = totalDistributed.toLocaleString();
        document.getElementById('invDistPercent').textContent = `${distPercent}%`;
        
        document.getElementById('inventoryTable').innerHTML = itemsWithDist.map(i => {
            const stockPercent = i.originalStock > 0 ? Math.round((i.stock_quantity / i.originalStock) * 100) : 0;
            const stockClass = stockPercent < 30 ? 'low' : (stockPercent < 60 ? 'medium' : '');
            const unit = getUnit(i.category);
            
            return `
                <tr>
                    <td><strong>${i.item_name}</strong></td>
                    <td>${i.category}</td>
                    <td>${i.originalStock} ${unit}</td>
                    <td>${i.distributed} ${unit}</td>
                    <td><span class="available-text">${i.stock_quantity} ${unit}</span></td>
                    <td>
                        <div class="stock-level">
                            <div class="stock-bar"><div class="stock-fill ${stockClass}" style="width:${stockPercent}%"></div></div>
                            <span class="stock-percent">${stockPercent}%</span>
                        </div>
                    </td>
                    <td class="actions">
                        <button class="btn btn-primary btn-sm" onclick="editItem(${i.item_id}, '${i.item_name}', '${i.category}', ${i.stock_quantity})">Edit</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) { console.error('Error:', error); }
}

function getUnit(category) {
    return { Food: 'kg', Water: 'L', Medical: 'kits', Hygiene: 'sets', Shelter: 'pcs' }[category] || 'pcs';
}

function editItem(id, name, category, quantity) {
    editingId = id;
    document.querySelector('#itemForm [name="item_name"]').value = name;
    document.querySelector('#itemForm [name="category"]').value = category;
    document.querySelector('#itemForm [name="stock_quantity"]').value = quantity;
    document.querySelector('#itemModal .modal-header h2').textContent = 'Edit Item';
    openModal('itemModal');
}

document.getElementById('itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.stock_quantity = parseInt(data.stock_quantity);
    try {
        await api(editingId ? `/relief-items/${editingId}` : '/relief-items/', editingId ? 'PUT' : 'POST', data);
        closeModal('itemModal');
        e.target.reset();
        editingId = null;
        loadInventory();
    } catch (error) { alert('Error: ' + error.message); }
});

async function deleteItem(id) {
    if (!confirm('Delete this item?')) return;
    try { await api(`/relief-items/${id}`, 'DELETE'); loadInventory(); }
    catch (error) { alert('Error: ' + error.message); }
}
