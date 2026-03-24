/**
 * sponsoring.js – A4: Sponsoring-Management
 */
import AppState, { generateItemId } from '../state.js';
import { formatEur, sumArray, sectionHeader, emptyState, showToast, showModal, statusBadge } from '../ui.js';

const SPONSOR_STATUSES = ['Angefragt', 'Verhandlung', 'Zugesagt', 'Abgerechnet'];

export default {
    id: 'sponsoring',
    label: 'Sponsoring-Management',

    render(container, event) {
        const packages = event.modules.sponsoring?.packages || [];
        const totalValue = packages.reduce((s, p) => s + (p.value || 0), 0);
        const confirmed = packages.filter(p => p.status === 'Zugesagt' || p.status === 'Abgerechnet');
        const confirmedValue = confirmed.reduce((s, p) => s + (p.value || 0), 0);

        container.innerHTML = `
            ${sectionHeader('Sponsoring-Management', 'Pakete definieren, Gegenleistungen tracken, Status verfolgen',
                '<button class="btn btn-primary btn-sm" id="btn-add-sponsor-pkg">+ Neues Paket</button>')}

            <div class="grid-4 mb-6">
                <div class="card"><div class="text-sm text-muted">Pakete gesamt</div><div class="kpi-value">${packages.length}</div></div>
                <div class="card"><div class="text-sm text-muted">Gesamtwert</div><div class="kpi-value">${formatEur(totalValue)}</div></div>
                <div class="card"><div class="text-sm text-muted">Bestätigt</div><div class="kpi-value text-green">${formatEur(confirmedValue)}</div></div>
                <div class="card"><div class="text-sm text-muted">Offen</div><div class="kpi-value text-orange">${formatEur(totalValue - confirmedValue)}</div></div>
            </div>

            <div class="card">
                <table class="data-table">
                    <thead>
                        <tr><th>Paket / Sponsor</th><th>Wert</th><th>Gegenleistung</th><th>Status</th><th></th></tr>
                    </thead>
                    <tbody>
                        ${packages.map((p, i) => `
                            <tr>
                                <td><strong>${p.name}</strong></td>
                                <td>${formatEur(p.value)}</td>
                                <td class="text-sm">${p.benefits || '–'}</td>
                                <td>${statusBadge(p.status)}</td>
                                <td class="cell-actions">
                                    <button class="btn btn-ghost btn-sm btn-edit-pkg" data-idx="${i}">Bearbeiten</button>
                                    <button class="btn btn-ghost btn-sm btn-delete-pkg" data-idx="${i}">&times;</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                ${packages.length === 0 ? emptyState('🏆', 'Keine Sponsoring-Pakete', 'Erstelle dein erstes Sponsoring-Paket.') : ''}
            </div>
        `;
    },

    init(container, event) {
        if (!event.modules.sponsoring) event.modules.sponsoring = { packages: [] };
        const packages = event.modules.sponsoring.packages;

        const openEditor = (pkg = null, idx = -1) => {
            const isNew = !pkg;
            const p = pkg || { name: '', value: 0, benefits: '', status: 'Angefragt' };
            showModal(isNew ? 'Neues Sponsoring-Paket' : 'Paket bearbeiten', `
                <div class="form-group">
                    <label>Paket / Sponsor</label>
                    <input type="text" class="form-control" id="sp-name" value="${p.name}">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Wert (€)</label>
                        <input type="number" class="form-control" id="sp-value" value="${p.value}">
                    </div>
                    <div class="form-group">
                        <label>Status</label>
                        <select class="form-control" id="sp-status">
                            ${SPONSOR_STATUSES.map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Gegenleistungen</label>
                    <textarea class="form-control" id="sp-benefits" rows="3">${p.benefits || ''}</textarea>
                </div>
            `, (modal) => {
                const data = {
                    id: p.id || generateItemId(),
                    name: modal.querySelector('#sp-name').value || 'Unbenannt',
                    value: parseFloat(modal.querySelector('#sp-value').value) || 0,
                    status: modal.querySelector('#sp-status').value,
                    benefits: modal.querySelector('#sp-benefits').value
                };
                if (isNew) packages.push(data);
                else Object.assign(packages[idx], data);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
                showToast(isNew ? 'Paket erstellt' : 'Paket aktualisiert');
            });
        };

        container.querySelector('#btn-add-sponsor-pkg')?.addEventListener('click', () => openEditor());

        container.querySelectorAll('.btn-edit-pkg').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.idx);
                openEditor(packages[idx], idx);
            });
        });

        container.querySelectorAll('.btn-delete-pkg').forEach(btn => {
            btn.addEventListener('click', () => {
                packages.splice(parseInt(btn.dataset.idx), 1);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
            });
        });
    }
};
