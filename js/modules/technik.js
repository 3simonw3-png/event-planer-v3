/**
 * technik.js – Technische Planung nach Gewerken
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

const GEWERKE = [
    { key: 'rigging', label: 'Rigging' },
    { key: 'audio', label: 'Audio / PA' },
    { key: 'licht', label: 'Licht' },
    { key: 'video', label: 'Video / LED' },
    { key: 'buehne', label: 'Bühne' }
];

function equipmentFormHtml(item = {}) {
    return `
        <div class="form-group">
            <label>Equipment</label>
            <input type="text" class="form-control" id="modal-tech-name" value="${item.name || ''}" placeholder="z.B. Line-Array Element" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Anzahl</label>
                <input type="number" class="form-control" id="modal-tech-qty" value="${item.quantity || 1}" min="1" />
            </div>
            <div class="form-group">
                <label>Gewicht (kg)</label>
                <input type="number" class="form-control" id="modal-tech-weight" value="${item.weight || 0}" min="0" step="0.1" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Leistung (W)</label>
                <input type="number" class="form-control" id="modal-tech-power" value="${item.power || 0}" min="0" />
            </div>
            <div class="form-group">
                <label>Aufbauzeit (h)</label>
                <input type="number" class="form-control" id="modal-tech-setup" value="${item.setupTime || 0}" min="0" step="0.5" />
            </div>
        </div>
        <div class="form-group">
            <label>Notizen</label>
            <textarea class="form-control" id="modal-tech-notes" rows="2">${item.notes || ''}</textarea>
        </div>
    `;
}

function readEquipmentData(overlay) {
    return {
        name: overlay.querySelector('#modal-tech-name').value.trim(),
        quantity: parseInt(overlay.querySelector('#modal-tech-qty').value) || 1,
        weight: parseFloat(overlay.querySelector('#modal-tech-weight').value) || 0,
        power: parseFloat(overlay.querySelector('#modal-tech-power').value) || 0,
        setupTime: parseFloat(overlay.querySelector('#modal-tech-setup').value) || 0,
        notes: overlay.querySelector('#modal-tech-notes').value.trim()
    };
}

export default {
    id: 'technik',
    label: 'Technik',

    render(container, event, level) {
        const gewerke = event.modules.technik.gewerke;

        const tabs = GEWERKE.map((g, i) => `
            <button class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm tab-btn" data-gewerk="${g.key}">${g.label}</button>
        `).join('');

        const panels = GEWERKE.map((g, i) => {
            const gw = gewerke[g.key] || { equipment: [], notes: '' };
            const eqs = gw.equipment || [];
            const totalWeight = eqs.reduce((s, e) => s + (e.weight || 0) * (e.quantity || 1), 0);
            const totalPower = eqs.reduce((s, e) => s + (e.power || 0) * (e.quantity || 1), 0);
            const totalSetup = eqs.reduce((s, e) => s + (e.setupTime || 0), 0);

            const rows = eqs.map(e => `
                <tr class="clickable-row" data-id="${e.id}" data-gewerk="${g.key}">
                    <td><strong>${e.name}</strong></td>
                    <td>${e.quantity}</td>
                    <td>${e.weight} kg</td>
                    <td>${e.power} W</td>
                    <td>${e.setupTime} h</td>
                    <td class="text-sm text-muted">${e.notes ? e.notes.substring(0, 30) + (e.notes.length > 30 ? '...' : '') : '–'}</td>
                    <td><button class="btn btn-ghost btn-sm btn-delete-eq" data-id="${e.id}" data-gewerk="${g.key}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
                </tr>
            `).join('');

            return `
                <div class="gewerk-panel" data-gewerk="${g.key}" style="${i === 0 ? '' : 'display:none'}">
                    <div class="grid-3 mb-4">
                        <div class="card">
                            <p class="text-muted text-sm">Gesamtgewicht</p>
                            <h3>${totalWeight.toFixed(1)} kg</h3>
                        </div>
                        <div class="card">
                            <p class="text-muted text-sm">Gesamtleistung</p>
                            <h3>${totalPower.toLocaleString('de-DE')} W</h3>
                        </div>
                        <div class="card">
                            <p class="text-muted text-sm">Aufbauzeit</p>
                            <h3>${totalSetup.toFixed(1)} h</h3>
                        </div>
                    </div>
                    ${eqs.length === 0 ? emptyState(icon('package', 'empty-icon'), 'Kein Equipment', `Fügen Sie Equipment für ${g.label} hinzu.`) : `
                        <div class="card">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Equipment</th>
                                        <th>Anzahl</th>
                                        <th>Gewicht</th>
                                        <th>Leistung</th>
                                        <th>Aufbauzeit</th>
                                        <th>Notizen</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>${rows}</tbody>
                            </table>
                        </div>
                    `}
                    <div class="mt-4">
                        <button class="btn btn-primary btn-add btn-add-eq" data-gewerk="${g.key}">${icon('plus', 'inline-icon')} Equipment hinzufügen</button>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            ${sectionHeader('Technische Planung', 'Equipment nach Gewerken verwalten')}
            <div class="flex gap-4 mb-4">${tabs}</div>
            ${panels}
        `;
    },

    init(container, event, level) {
        const gewerke = event.modules.technik.gewerke;

        // Tab switching
        container.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                container.querySelectorAll('.tab-btn').forEach(b => { b.classList.remove('btn-primary'); b.classList.add('btn-secondary'); });
                btn.classList.remove('btn-secondary');
                btn.classList.add('btn-primary');
                const gw = btn.dataset.gewerk;
                container.querySelectorAll('.gewerk-panel').forEach(p => { p.style.display = p.dataset.gewerk === gw ? '' : 'none'; });
            });
        });

        // Add equipment
        container.querySelectorAll('.btn-add-eq').forEach(btn => {
            btn.addEventListener('click', () => {
                const gwKey = btn.dataset.gewerk;
                const gwLabel = GEWERKE.find(g => g.key === gwKey)?.label || gwKey;
                showModal(`Equipment hinzufügen – ${gwLabel}`, equipmentFormHtml(), (overlay) => {
                    const vals = readEquipmentData(overlay);
                    if (!vals.name) { showToast('Bitte Bezeichnung eingeben', 'error'); return; }
                    if (!gewerke[gwKey]) gewerke[gwKey] = { equipment: [], notes: '' };
                    gewerke[gwKey].equipment.push({ id: generateItemId(), ...vals });
                    AppState.save();
                    showToast('Equipment hinzugefügt');
                    this.render(container, event, level);
                    this.init(container, event, level);
                    // Re-activate same tab
                    const tabBtn = container.querySelector(`.tab-btn[data-gewerk="${gwKey}"]`);
                    if (tabBtn) tabBtn.click();
                });
            });
        });

        // Edit equipment
        container.querySelectorAll('.clickable-row[data-gewerk]').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-eq')) return;
                const gwKey = row.dataset.gewerk;
                const id = row.dataset.id;
                const eq = gewerke[gwKey]?.equipment.find(e => e.id === id);
                if (!eq) return;
                showModal('Equipment bearbeiten', equipmentFormHtml(eq), (overlay) => {
                    Object.assign(eq, readEquipmentData(overlay));
                    AppState.save();
                    showToast('Equipment aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                    const tabBtn = container.querySelector(`.tab-btn[data-gewerk="${gwKey}"]`);
                    if (tabBtn) tabBtn.click();
                });
            });
        });

        // Delete equipment
        container.querySelectorAll('.btn-delete-eq').forEach(btn => {
            btn.addEventListener('click', () => {
                const gwKey = btn.dataset.gewerk;
                const id = btn.dataset.id;
                if (gewerke[gwKey]) {
                    gewerke[gwKey].equipment = gewerke[gwKey].equipment.filter(e => e.id !== id);
                    AppState.save();
                    showToast('Equipment entfernt');
                    this.render(container, event, level);
                    this.init(container, event, level);
                    const tabBtn = container.querySelector(`.tab-btn[data-gewerk="${gwKey}"]`);
                    if (tabBtn) tabBtn.click();
                }
            });
        });
    }
};
