/**
 * dienstleister.js – Dienstleister-Datenbank Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

const CATEGORIES = ['Tontechnik', 'Lichttechnik', 'Catering', 'Security', 'Messebau', 'Dekoration', 'Transport', 'Sonstiges'];

function starsText(rating) {
    const r = Math.max(1, Math.min(5, parseInt(rating) || 0));
    return '\u2605'.repeat(r) + '\u2606'.repeat(5 - r);
}

function contactFormHtml(contact = {}) {
    return `
        <div class="form-group">
            <label>Name</label>
            <input type="text" class="form-control" id="modal-dl-name" value="${contact.name || ''}" placeholder="Firmenname" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Kategorie</label>
                <select class="form-control" id="modal-dl-category">
                    ${CATEGORIES.map(c => `<option value="${c}" ${contact.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Bewertung</label>
                <select class="form-control" id="modal-dl-rating">
                    ${[1,2,3,4,5].map(r => `<option value="${r}" ${(contact.rating || 3) == r ? 'selected' : ''}>${r} - ${starsText(r)}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Telefon</label>
                <input type="tel" class="form-control" id="modal-dl-phone" value="${contact.phone || ''}" placeholder="+49 ..." />
            </div>
            <div class="form-group">
                <label>E-Mail</label>
                <input type="email" class="form-control" id="modal-dl-email" value="${contact.email || ''}" placeholder="info@..." />
            </div>
        </div>
        <div class="form-group">
            <label>Notizen</label>
            <textarea class="form-control" id="modal-dl-notes" rows="3" placeholder="Anmerkungen, Erfahrungen...">${contact.notes || ''}</textarea>
        </div>
    `;
}

function readModalData(overlay) {
    return {
        name: overlay.querySelector('#modal-dl-name').value.trim(),
        category: overlay.querySelector('#modal-dl-category').value,
        phone: overlay.querySelector('#modal-dl-phone').value.trim(),
        email: overlay.querySelector('#modal-dl-email').value.trim(),
        rating: parseInt(overlay.querySelector('#modal-dl-rating').value) || 3,
        notes: overlay.querySelector('#modal-dl-notes').value.trim()
    };
}

export default {
    id: 'dienstleister',
    label: 'Dienstleister',

    render(container, event, level) {
        const data = event.modules.dienstleister;
        const contacts = data.contacts || [];

        const rows = contacts.map(c => `
            <tr class="clickable-row" data-id="${c.id}">
                <td><strong>${c.name}</strong></td>
                <td>${c.category}</td>
                <td>${c.phone || '–'}</td>
                <td>${c.email || '–'}</td>
                <td>${starsText(c.rating)}</td>
                <td class="text-sm text-muted">${c.notes ? c.notes.substring(0, 40) + (c.notes.length > 40 ? '...' : '') : '–'}</td>
                <td><button class="btn btn-ghost btn-sm btn-delete-dl" data-id="${c.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Dienstleister', `${contacts.length} Kontakt${contacts.length !== 1 ? 'e' : ''} gespeichert`,
                `<button class="btn btn-primary btn-add" id="btn-new-dl">${icon('plus', 'inline-icon')} Neuer Dienstleister</button>`
            )}
            ${contacts.length === 0 ? emptyState(icon('users', 'empty-icon'), 'Keine Dienstleister', 'Legen Sie Ihre Dienstleister-Kontakte an.') : `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Kategorie</th>
                                <th>Telefon</th>
                                <th>E-Mail</th>
                                <th>Bewertung</th>
                                <th>Notizen</th>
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
        const data = event.modules.dienstleister;

        container.querySelector('#btn-new-dl')?.addEventListener('click', () => {
            showModal('Neuer Dienstleister', contactFormHtml(), (overlay) => {
                const vals = readModalData(overlay);
                if (!vals.name) { showToast('Bitte Name eingeben', 'error'); return; }
                data.contacts.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Dienstleister hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-dl')) return;
                const id = row.dataset.id;
                const contact = data.contacts.find(c => c.id === id);
                if (!contact) return;
                showModal('Dienstleister bearbeiten', contactFormHtml(contact), (overlay) => {
                    Object.assign(contact, readModalData(overlay));
                    AppState.save();
                    showToast('Dienstleister aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        container.querySelectorAll('.btn-delete-dl').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.id;
                data.contacts = data.contacts.filter(c => c.id !== id);
                AppState.save();
                showToast('Dienstleister entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
