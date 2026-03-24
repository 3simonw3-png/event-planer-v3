/**
 * genehmigungen.js – Genehmigungen & Behörden-Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, priorityBadge, icon } from '../ui.js';

const STATUS_OPTIONS = ['Ausstehend', 'Beantragt', 'Genehmigt', 'Abgelehnt'];

function getData(event) {
    if (!event.modules.genehmigungen) {
        event.modules.genehmigungen = { items: [] };
    }
    return event.modules.genehmigungen;
}

function save(event) {
    AppState.updateEvent(event.id, { modules: event.modules });
}

function isOverdue(item) {
    if (item.status === 'Genehmigt') return false;
    if (!item.deadline) return false;
    const today = new Date().toISOString().split('T')[0];
    return item.deadline < today;
}

export default {
    id: 'genehmigungen',
    label: 'Genehmigungen',

    render(container, event, level) {
        const data = getData(event);
        const items = data.items || [];

        const total = items.length;
        const approved = items.filter(i => i.status === 'Genehmigt').length;
        const pending = items.filter(i => i.status === 'Ausstehend' || i.status === 'Beantragt').length;
        const overdue = items.filter(i => isOverdue(i)).length;

        const rowsHtml = items.length === 0
            ? `<tr><td colspan="6" style="text-align:center;padding:2rem;">
                ${emptyState('📄', 'Keine Genehmigungen', 'Füge die erste Genehmigung hinzu.',
                    `<button class="btn btn-primary" id="btn-new-permit-empty">${icon('plus')} Neue Genehmigung</button>`)}
               </td></tr>`
            : items.map(item => {
                const overdueClass = isOverdue(item) ? 'style="background:rgba(239,68,68,0.08);"' : '';
                const statusOptions = STATUS_OPTIONS.map(s =>
                    `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`
                ).join('');
                return `
                    <tr ${overdueClass}>
                        <td>
                            <strong>${item.name}</strong>
                            ${isOverdue(item) ? '<br><span class="badge badge-danger" style="margin-top:0.25rem;">Überfällig</span>' : ''}
                        </td>
                        <td>${item.authority || '–'}</td>
                        <td>${formatDate(item.deadline)}${isOverdue(item) ? ' ⚠️' : ''}</td>
                        <td>${item.contact || '–'}</td>
                        <td>
                            <select class="form-control btn-sm" data-permit-id="${item.id}" data-action="status" style="width:auto;padding:0.25rem 0.5rem;">
                                ${statusOptions}
                            </select>
                        </td>
                        <td>
                            <button class="btn btn-ghost btn-sm btn-delete-permit" data-permit-id="${item.id}" title="Löschen">${icon('trash-2')}</button>
                        </td>
                    </tr>
                `;
            }).join('');

        container.innerHTML = `
            ${sectionHeader('Genehmigungen', '',
                `<button class="btn btn-primary" id="btn-new-permit">${icon('plus')} Neue Genehmigung</button>`)}

            <div class="grid-3 mb-4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;">
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Gesamt</div>
                    <div style="font-size:1.5rem;font-weight:700;">${total}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Genehmigt</div>
                    <div style="font-size:1.5rem;font-weight:700;color:#22c55e;">${approved}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Ausstehend</div>
                    <div style="font-size:1.5rem;font-weight:700;color:#f59e0b;">${pending}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Überfällig</div>
                    <div style="font-size:1.5rem;font-weight:700;color:#ef4444;">${overdue}</div>
                </div>
            </div>

            <div class="card">
                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Genehmigung</th>
                                <th>Behörde</th>
                                <th>Frist</th>
                                <th>Ansprechpartner</th>
                                <th>Status</th>
                                <th style="width:50px;"></th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    init(container, event, level) {
        const data = getData(event);
        const rerender = () => { this.render(container, event, level); this.init(container, event, level); };

        const openNewModal = () => {
            const statusOptions = STATUS_OPTIONS.map(s => `<option value="${s}">${s}</option>`).join('');
            showModal('Neue Genehmigung', `
                <div class="form-group">
                    <label>Genehmigung</label>
                    <input type="text" class="form-control" id="modal-permit-name" placeholder="z.B. Veranstaltungsgenehmigung">
                </div>
                <div class="form-group">
                    <label>Behörde</label>
                    <input type="text" class="form-control" id="modal-permit-authority" placeholder="z.B. Ordnungsamt">
                </div>
                <div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">
                    <div class="form-group">
                        <label>Frist</label>
                        <input type="date" class="form-control" id="modal-permit-deadline">
                    </div>
                    <div class="form-group">
                        <label>Status</label>
                        <select class="form-control" id="modal-permit-status">${statusOptions}</select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Ansprechpartner</label>
                    <input type="text" class="form-control" id="modal-permit-contact" placeholder="Name / Telefon">
                </div>
            `, (overlay) => {
                const name = overlay.querySelector('#modal-permit-name').value.trim();
                if (!name) { showToast('Bitte einen Namen eingeben.', 'error'); return; }
                data.items.push({
                    id: generateItemId(),
                    name,
                    authority: overlay.querySelector('#modal-permit-authority').value.trim(),
                    deadline: overlay.querySelector('#modal-permit-deadline').value,
                    contact: overlay.querySelector('#modal-permit-contact').value.trim(),
                    status: overlay.querySelector('#modal-permit-status').value
                });
                save(event);
                showToast('Genehmigung hinzugefügt.');
                rerender();
            });
        };

        // New permit buttons (header + empty state)
        const btnNew = container.querySelector('#btn-new-permit');
        if (btnNew) btnNew.addEventListener('click', openNewModal);
        const btnNewEmpty = container.querySelector('#btn-new-permit-empty');
        if (btnNewEmpty) btnNewEmpty.addEventListener('click', openNewModal);

        // Status change
        container.querySelectorAll('select[data-action="status"]').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const permitId = e.target.getAttribute('data-permit-id');
                const item = data.items.find(i => i.id === permitId);
                if (!item) return;
                item.status = e.target.value;
                save(event);
                rerender();
            });
        });

        // Delete permit
        container.querySelectorAll('.btn-delete-permit').forEach(btn => {
            btn.addEventListener('click', () => {
                const permitId = btn.getAttribute('data-permit-id');
                data.items = data.items.filter(i => i.id !== permitId);
                save(event);
                showToast('Genehmigung entfernt.');
                rerender();
            });
        });
    }
};
