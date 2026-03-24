/**
 * kommunikation.js – D3: Kommunikations-Hub
 */
import AppState, { generateItemId } from '../state.js';
import { formatDate, formatDateTime, sectionHeader, emptyState, showToast, showModal } from '../ui.js';

export default {
    id: 'kommunikation',
    label: 'Kommunikations-Hub',

    render(container, event) {
        if (!event.modules.kommunikation) event.modules.kommunikation = { updates: [] };
        const updates = event.modules.kommunikation.updates;

        container.innerHTML = `
            ${sectionHeader('Kommunikations-Hub', 'Strukturierte Updates und Entscheidungen – kein Chat, sondern Info-Board',
                '<button class="btn btn-primary btn-sm" id="btn-add-update">+ Neues Update</button>')}

            <div class="card">
                ${updates.length === 0 ? emptyState('📋', 'Keine Updates', 'Dokumentiere Entscheidungen und Infos für dein Team.') : ''}
                ${updates.slice().reverse().map((u, i) => `
                    <div class="card mb-4" style="border-left: 4px solid ${u.type === 'Entscheidung' ? 'var(--primary)' : u.type === 'Warnung' ? 'var(--warning)' : 'var(--success)'}">
                        <div class="flex justify-between items-center mb-2">
                            <div>
                                <span class="badge ${u.type === 'Entscheidung' ? 'badge-primary' : u.type === 'Warnung' ? 'badge-warning' : 'badge-info'}">${u.type}</span>
                                <strong class="ml-2" style="margin-left:8px;">${u.title}</strong>
                            </div>
                            <div class="flex gap-2 items-center">
                                <span class="text-xs text-muted">${formatDateTime(u.createdAt)}</span>
                                <button class="btn btn-ghost btn-sm btn-delete-update" data-idx="${updates.length - 1 - i}">&times;</button>
                            </div>
                        </div>
                        <p class="text-sm">${u.content}</p>
                        ${u.audience ? `<div class="text-xs text-muted mt-2">Betrifft: ${u.audience}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        `;
    },

    init(container, event) {
        const updates = event.modules.kommunikation.updates;

        container.querySelector('#btn-add-update')?.addEventListener('click', () => {
            showModal('Neues Update', `
                <div class="form-group">
                    <label>Typ</label>
                    <select class="form-control" id="upd-type">
                        <option>Info</option>
                        <option>Entscheidung</option>
                        <option>Warnung</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Titel</label>
                    <input type="text" class="form-control" id="upd-title">
                </div>
                <div class="form-group">
                    <label>Inhalt</label>
                    <textarea class="form-control" id="upd-content" rows="4"></textarea>
                </div>
                <div class="form-group">
                    <label>Betrifft (optional)</label>
                    <input type="text" class="form-control" id="upd-audience" placeholder="z.B. Technik-Team, alle Dienstleister">
                </div>
            `, (modal) => {
                updates.push({
                    id: generateItemId(),
                    type: modal.querySelector('#upd-type').value,
                    title: modal.querySelector('#upd-title').value || 'Update',
                    content: modal.querySelector('#upd-content').value,
                    audience: modal.querySelector('#upd-audience').value,
                    createdAt: new Date().toISOString()
                });
                AppState.save();
                this.render(container, event);
                this.init(container, event);
                showToast('Update veröffentlicht');
            });
        });

        container.querySelectorAll('.btn-delete-update').forEach(btn => {
            btn.addEventListener('click', () => {
                updates.splice(parseInt(btn.dataset.idx), 1);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
            });
        });
    }
};
