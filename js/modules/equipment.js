/**
 * equipment.js – Equipment-Inventar Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

const STATUS_OPTIONS = ['Verfügbar', 'Reserviert', 'Ausgeliehen'];
const OWNERSHIP_OPTIONS = ['Eigen', 'Miete'];

function itemFormHtml(item = {}) {
    return `
        <div class="form-group">
            <label>Bezeichnung</label>
            <input type="text" class="form-control" id="modal-eq-name" value="${item.name || ''}" placeholder="z.B. Beamer Epson EB-L1755U" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Kategorie</label>
                <input type="text" class="form-control" id="modal-eq-category" value="${item.category || ''}" placeholder="z.B. Video, Audio, Licht" />
            </div>
            <div class="form-group">
                <label>Menge</label>
                <input type="number" class="form-control" id="modal-eq-qty" value="${item.quantity || 1}" min="1" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Status</label>
                <select class="form-control" id="modal-eq-status">
                    ${STATUS_OPTIONS.map(s => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Eigentum</label>
                <select class="form-control" id="modal-eq-ownership">
                    ${OWNERSHIP_OPTIONS.map(o => `<option value="${o}" ${item.ownership === o ? 'selected' : ''}>${o}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="form-group">
            <label>Kosten (\u20ac)</label>
            <div class="input-with-unit">
                <input type="number" class="form-control" id="modal-eq-cost" value="${item.cost || 0}" min="0" step="0.01" />
                <span class="unit-append">\u20ac</span>
            </div>
        </div>
    `;
}

function readItemData(overlay) {
    return {
        name: overlay.querySelector('#modal-eq-name').value.trim(),
        category: overlay.querySelector('#modal-eq-category').value.trim(),
        quantity: parseInt(overlay.querySelector('#modal-eq-qty').value) || 1,
        status: overlay.querySelector('#modal-eq-status').value,
        ownership: overlay.querySelector('#modal-eq-ownership').value,
        cost: parseFloat(overlay.querySelector('#modal-eq-cost').value) || 0
    };
}

function statusClass(status) {
    const map = { 'Verfügbar': '', 'Reserviert': 'badge-warning', 'Ausgeliehen': 'badge-danger' };
    return map[status] || '';
}

export default {
    id: 'equipment',
    label: 'Equipment',

    render(container, event, level) {
        const data = event.modules.equipment;
        const items = data.items || [];
        const totalItems = items.reduce((s, i) => s + (i.quantity || 1), 0);
        const eigenCount = items.filter(i => i.ownership === 'Eigen').reduce((s, i) => s + (i.quantity || 1), 0);
        const mietkosten = items.filter(i => i.ownership === 'Miete').reduce((s, i) => s + (i.cost || 0), 0);

        const rows = items.map(i => `
            <tr class="clickable-row" data-id="${i.id}">
                <td><strong>${i.name}</strong></td>
                <td>${i.category || '–'}</td>
                <td>${i.quantity}</td>
                <td><span class="badge ${statusClass(i.status)}">${i.status}</span></td>
                <td>${i.ownership}</td>
                <td>${formatEur(i.cost)}</td>
                <td><button class="btn btn-ghost btn-sm btn-delete-eq" data-id="${i.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Equipment-Inventar', 'Geräte und Material verwalten',
                `<button class="btn btn-primary btn-add" id="btn-new-eq">${icon('plus', 'inline-icon')} Neues Equipment</button>`
            )}
            <div class="grid-3 mb-4">
                <div class="card">
                    <p class="text-muted text-sm">Gesamt Positionen</p>
                    <h2>${totalItems}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Eigenbestand</p>
                    <h2>${eigenCount}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Mietkosten gesamt</p>
                    <h2>${formatEur(mietkosten)}</h2>
                </div>
            </div>
            ${items.length === 0 ? emptyState(icon('package', 'empty-icon'), 'Kein Equipment', 'Legen Sie Ihr Equipment-Inventar an.') : `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Bezeichnung</th>
                                <th>Kategorie</th>
                                <th>Menge</th>
                                <th>Status</th>
                                <th>Eigentum</th>
                                <th>Kosten</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `}
        `;
    },

    init(container, event, level) {
        const data = event.modules.equipment;

        container.querySelector('#btn-new-eq')?.addEventListener('click', () => {
            showModal('Neues Equipment', itemFormHtml(), (overlay) => {
                const vals = readItemData(overlay);
                if (!vals.name) { showToast('Bitte Bezeichnung eingeben', 'error'); return; }
                data.items.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Equipment hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-eq')) return;
                const id = row.dataset.id;
                const item = data.items.find(i => i.id === id);
                if (!item) return;
                showModal('Equipment bearbeiten', itemFormHtml(item), (overlay) => {
                    Object.assign(item, readItemData(overlay));
                    AppState.save();
                    showToast('Equipment aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        container.querySelectorAll('.btn-delete-eq').forEach(btn => {
            btn.addEventListener('click', () => {
                data.items = data.items.filter(i => i.id !== btn.dataset.id);
                AppState.save();
                showToast('Equipment entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
