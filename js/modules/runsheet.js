/**
 * runsheet.js – Zeitplan / Runsheet-Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, priorityBadge, icon } from '../ui.js';

function getData(event) {
    if (!event.modules.runsheet) {
        event.modules.runsheet = { entries: [] };
    }
    return event.modules.runsheet;
}

function save(event) {
    AppState.updateEvent(event.id, { modules: event.modules });
}

function sortEntries(entries) {
    entries.sort((a, b) => {
        if (!a.time && !b.time) return 0;
        if (!a.time) return 1;
        if (!b.time) return -1;
        return a.time.localeCompare(b.time);
    });
}

export default {
    id: 'runsheet',
    label: 'Zeitplan / Runsheet',

    render(container, event, level) {
        const data = getData(event);
        const entries = data.entries || [];
        sortEntries(entries);

        const rowsHtml = entries.length === 0
            ? `<tr><td colspan="7" style="text-align:center;padding:2rem;">
                ${emptyState('🕐', 'Kein Ablauf geplant', 'Füge den ersten Eintrag hinzu, um den Ablauf zu planen.')}
               </td></tr>`
            : entries.map(entry => `
                <tr>
                    <td class="runsheet-time">
                        <input type="time" class="form-control" data-entry-id="${entry.id}" data-field="time" value="${entry.time || ''}">
                    </td>
                    <td>
                        <input type="text" class="form-control" data-entry-id="${entry.id}" data-field="what" value="${entry.what || ''}" placeholder="Programmpunkt">
                    </td>
                    <td>
                        <input type="text" class="form-control" data-entry-id="${entry.id}" data-field="who" value="${entry.who || ''}" placeholder="Verantwortlich">
                    </td>
                    <td>
                        <input type="text" class="form-control" data-entry-id="${entry.id}" data-field="where" value="${entry.where || ''}" placeholder="Ort / Bühne">
                    </td>
                    <td>
                        <input type="text" class="form-control" data-entry-id="${entry.id}" data-field="techCue" value="${entry.techCue || ''}" placeholder="Technik-Hinweis">
                    </td>
                    <td>
                        <input type="text" class="form-control" data-entry-id="${entry.id}" data-field="notes" value="${entry.notes || ''}" placeholder="Notizen">
                    </td>
                    <td>
                        <button class="btn btn-ghost btn-sm btn-delete-entry" data-entry-id="${entry.id}" title="Löschen">${icon('trash-2')}</button>
                    </td>
                </tr>
            `).join('');

        container.innerHTML = `
            ${sectionHeader('Zeitplan / Runsheet', `${entries.length} Einträge`,
                `<button class="btn btn-primary" id="btn-new-entry">${icon('plus')} Neuer Eintrag</button>`)}

            <div class="card">
                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:100px;">Zeit</th>
                                <th>Was</th>
                                <th>Wer</th>
                                <th>Wo</th>
                                <th>Technik-Cue</th>
                                <th>Notizen</th>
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

        // New entry
        const btnNew = container.querySelector('#btn-new-entry');
        if (btnNew) {
            btnNew.addEventListener('click', () => {
                data.entries.push({
                    id: generateItemId(),
                    time: '',
                    what: '',
                    who: '',
                    where: '',
                    techCue: '',
                    notes: ''
                });
                save(event);
                rerender();
                showToast('Neuer Eintrag hinzugefügt.');
            });
        }

        // Inline editing
        container.querySelectorAll('input[data-entry-id]').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const entryId = e.target.getAttribute('data-entry-id');
                const field = e.target.getAttribute('data-field');
                const entry = data.entries.find(en => en.id === entryId);
                if (!entry) return;
                entry[field] = e.target.value;
                save(event);
                // Re-sort on time change
                if (field === 'time') {
                    rerender();
                }
            });
        });

        // Delete entry
        container.querySelectorAll('.btn-delete-entry').forEach(btn => {
            btn.addEventListener('click', () => {
                const entryId = btn.getAttribute('data-entry-id');
                data.entries = data.entries.filter(en => en.id !== entryId);
                save(event);
                showToast('Eintrag entfernt.');
                rerender();
            });
        });
    }
};
