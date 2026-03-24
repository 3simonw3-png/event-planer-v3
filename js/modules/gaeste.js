/**
 * gaeste.js – D4: Gäste-/Teilnehmermanagement
 */
import AppState, { generateItemId } from '../state.js';
import { sectionHeader, emptyState, showToast, showModal, statusBadge } from '../ui.js';

const GUEST_STATUSES = ['Eingeladen', 'Zugesagt', 'Abgesagt', 'Eingecheckt', 'No-Show'];

export default {
    id: 'gaeste',
    label: 'Gästemanagement',

    render(container, event) {
        if (!event.modules.gaeste) event.modules.gaeste = { guests: [] };
        const guests = event.modules.gaeste.guests;
        const total = guests.length;
        const zugesagt = guests.filter(g => g.status === 'Zugesagt' || g.status === 'Eingecheckt').length;
        const eingecheckt = guests.filter(g => g.status === 'Eingecheckt').length;
        const abgesagt = guests.filter(g => g.status === 'Abgesagt').length;

        container.innerHTML = `
            ${sectionHeader('Gästemanagement', 'Listen, RSVPs, Akkreditierung & Check-in',
                '<button class="btn btn-primary btn-sm" id="btn-add-guest">+ Gast hinzufügen</button>')}

            <div class="grid-4 mb-6">
                <div class="card"><div class="text-sm text-muted">Eingeladen</div><div class="kpi-value">${total}</div></div>
                <div class="card"><div class="text-sm text-muted">Zugesagt</div><div class="kpi-value text-green">${zugesagt}</div></div>
                <div class="card"><div class="text-sm text-muted">Eingecheckt</div><div class="kpi-value text-primary">${eingecheckt}</div></div>
                <div class="card"><div class="text-sm text-muted">Abgesagt</div><div class="kpi-value text-red">${abgesagt}</div></div>
            </div>

            <div class="card">
                <table class="data-table">
                    <thead>
                        <tr><th>Name</th><th>E-Mail</th><th>Kategorie</th><th>Ticket-Typ</th><th>Status</th><th></th></tr>
                    </thead>
                    <tbody>
                        ${guests.map((g, i) => `
                            <tr>
                                <td><strong>${g.name}</strong></td>
                                <td class="text-sm">${g.email || '–'}</td>
                                <td class="text-sm">${g.category || '–'}</td>
                                <td class="text-sm">${g.ticketType || '–'}</td>
                                <td>${statusBadge(g.status)}</td>
                                <td class="cell-actions">
                                    <button class="btn btn-ghost btn-sm btn-edit-guest" data-idx="${i}">Bearbeiten</button>
                                    ${g.status !== 'Eingecheckt' ? `<button class="btn btn-sm btn-success btn-checkin" data-idx="${i}">Check-in</button>` : ''}
                                    <button class="btn btn-ghost btn-sm btn-delete-guest" data-idx="${i}">&times;</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                ${guests.length === 0 ? emptyState('👥', 'Keine Gäste', 'Füge Gäste zu deiner Teilnehmerliste hinzu.') : ''}
            </div>
        `;
    },

    init(container, event) {
        const guests = event.modules.gaeste.guests;

        const openEditor = (guest = null, idx = -1) => {
            const isNew = !guest;
            const g = guest || { name: '', email: '', category: '', ticketType: '', status: 'Eingeladen' };
            showModal(isNew ? 'Neuer Gast' : 'Gast bearbeiten', `
                <div class="form-row">
                    <div class="form-group"><label>Name</label><input type="text" class="form-control" id="g-name" value="${g.name}"></div>
                    <div class="form-group"><label>E-Mail</label><input type="email" class="form-control" id="g-email" value="${g.email || ''}"></div>
                </div>
                <div class="form-row">
                    <div class="form-group"><label>Kategorie</label><input type="text" class="form-control" id="g-cat" value="${g.category || ''}" placeholder="VIP, Presse, Speaker..."></div>
                    <div class="form-group"><label>Ticket-Typ</label><input type="text" class="form-control" id="g-ticket" value="${g.ticketType || ''}"></div>
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select class="form-control" id="g-status">
                        ${GUEST_STATUSES.map(s => `<option ${s === g.status ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                </div>
            `, (modal) => {
                const data = {
                    id: g.id || generateItemId(),
                    name: modal.querySelector('#g-name').value || 'Unbenannt',
                    email: modal.querySelector('#g-email').value,
                    category: modal.querySelector('#g-cat').value,
                    ticketType: modal.querySelector('#g-ticket').value,
                    status: modal.querySelector('#g-status').value
                };
                if (isNew) guests.push(data);
                else Object.assign(guests[idx], data);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
                showToast(isNew ? 'Gast hinzugefügt' : 'Gast aktualisiert');
            });
        };

        container.querySelector('#btn-add-guest')?.addEventListener('click', () => openEditor());

        container.querySelectorAll('.btn-edit-guest').forEach(btn => {
            btn.addEventListener('click', () => openEditor(guests[parseInt(btn.dataset.idx)], parseInt(btn.dataset.idx)));
        });

        container.querySelectorAll('.btn-checkin').forEach(btn => {
            btn.addEventListener('click', () => {
                guests[parseInt(btn.dataset.idx)].status = 'Eingecheckt';
                AppState.save();
                this.render(container, event);
                this.init(container, event);
                showToast('Check-in erfolgreich');
            });
        });

        container.querySelectorAll('.btn-delete-guest').forEach(btn => {
            btn.addEventListener('click', () => {
                guests.splice(parseInt(btn.dataset.idx), 1);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
            });
        });
    }
};
