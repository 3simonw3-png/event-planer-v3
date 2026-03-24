/**
 * crew.js – Crew-Planung & Schichtplan Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

function shiftFormHtml(shift = {}) {
    return `
        <div class="form-row">
            <div class="form-group">
                <label>Person</label>
                <input type="text" class="form-control" id="modal-crew-person" value="${shift.person || ''}" placeholder="Name" />
            </div>
            <div class="form-group">
                <label>Rolle</label>
                <input type="text" class="form-control" id="modal-crew-role" value="${shift.role || ''}" placeholder="z.B. Tontechniker" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Bereich</label>
                <input type="text" class="form-control" id="modal-crew-area" value="${shift.area || ''}" placeholder="z.B. Hauptbühne" />
            </div>
            <div class="form-group">
                <label>Tag</label>
                <input type="date" class="form-control" id="modal-crew-day" value="${shift.day || ''}" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Schichtbeginn</label>
                <input type="time" class="form-control" id="modal-crew-start" value="${shift.startTime || ''}" />
            </div>
            <div class="form-group">
                <label>Schichtende</label>
                <input type="time" class="form-control" id="modal-crew-end" value="${shift.endTime || ''}" />
            </div>
        </div>
    `;
}

function readShiftData(overlay) {
    return {
        person: overlay.querySelector('#modal-crew-person').value.trim(),
        role: overlay.querySelector('#modal-crew-role').value.trim(),
        area: overlay.querySelector('#modal-crew-area').value.trim(),
        day: overlay.querySelector('#modal-crew-day').value,
        startTime: overlay.querySelector('#modal-crew-start').value,
        endTime: overlay.querySelector('#modal-crew-end').value
    };
}

function groupByDay(shifts) {
    const groups = {};
    shifts.forEach(s => {
        const key = s.day || 'Kein Datum';
        if (!groups[key]) groups[key] = [];
        groups[key].push(s);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
}

export default {
    id: 'crew',
    label: 'Crew',

    render(container, event, level) {
        const data = event.modules.crew;
        const shifts = data.shifts || [];
        const uniquePersons = new Set(shifts.map(s => s.person)).size;
        const days = groupByDay(shifts);

        const dayBlocks = days.map(([day, dayShifts]) => {
            const rows = dayShifts.map(s => `
                <tr class="clickable-row" data-id="${s.id}">
                    <td><strong>${s.person}</strong></td>
                    <td>${s.role || '–'}</td>
                    <td>${s.area || '–'}</td>
                    <td>${s.startTime || '–'}</td>
                    <td>${s.endTime || '–'}</td>
                    <td><button class="btn btn-ghost btn-sm btn-delete-shift" data-id="${s.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
                </tr>
            `).join('');

            return `
                <div class="card mt-4">
                    <h3 class="mb-4">${day === 'Kein Datum' ? day : formatDate(day)} <span class="badge badge-info">${dayShifts.length} Schichten</span></h3>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Person</th>
                                <th>Rolle</th>
                                <th>Bereich</th>
                                <th>Schichtbeginn</th>
                                <th>Schichtende</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            ${sectionHeader('Crew-Planung', 'Schichtplan und Personaleinsatz',
                `<button class="btn btn-primary btn-add" id="btn-new-shift">${icon('plus', 'inline-icon')} Neue Schicht</button>`
            )}
            <div class="grid-2 mb-4">
                <div class="card">
                    <p class="text-muted text-sm">Gesamt Schichten</p>
                    <h2>${shifts.length}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Personen</p>
                    <h2>${uniquePersons}</h2>
                </div>
            </div>
            ${shifts.length === 0 ? emptyState(icon('users', 'empty-icon'), 'Keine Schichten', 'Legen Sie Crew-Schichten an.') : dayBlocks}
        `;
    },

    init(container, event, level) {
        const data = event.modules.crew;

        container.querySelector('#btn-new-shift')?.addEventListener('click', () => {
            showModal('Neue Schicht', shiftFormHtml(), (overlay) => {
                const vals = readShiftData(overlay);
                if (!vals.person) { showToast('Bitte Person eingeben', 'error'); return; }
                data.shifts.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Schicht hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-shift')) return;
                const id = row.dataset.id;
                const shift = data.shifts.find(s => s.id === id);
                if (!shift) return;
                showModal('Schicht bearbeiten', shiftFormHtml(shift), (overlay) => {
                    Object.assign(shift, readShiftData(overlay));
                    AppState.save();
                    showToast('Schicht aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        container.querySelectorAll('.btn-delete-shift').forEach(btn => {
            btn.addEventListener('click', () => {
                data.shifts = data.shifts.filter(s => s.id !== btn.dataset.id);
                AppState.save();
                showToast('Schicht entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
