/**
 * checklists.js – Checklisten-Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, priorityBadge, icon } from '../ui.js';

const TEMPLATES = {
    'vor-dem-event': {
        name: 'Vor dem Event',
        items: [
            'Location-Vertrag unterschrieben',
            'Versicherung abgeschlossen',
            'Technik-Dienstleister beauftragt',
            'Catering bestätigt',
            'Einladungen versendet',
            'Namensschilder gedruckt',
            'Wegweiser/Beschilderung vorbereitet',
            'Notfallplan erstellt'
        ]
    },
    'aufbautag': {
        name: 'Aufbautag',
        items: [
            'Schlüssel / Zugang erhalten',
            'Strom- und Wasseranschlüsse geprüft',
            'Bühne aufgebaut',
            'Tontechnik installiert und getestet',
            'Lichttechnik installiert und getestet',
            'Tische und Stühle aufgestellt',
            'Deko angebracht',
            'Catering-Bereich eingerichtet',
            'Einlass-Bereich vorbereitet',
            'Fluchtwege freigehalten und markiert'
        ]
    },
    'abbau': {
        name: 'Abbau',
        items: [
            'Technik abgebaut und verpackt',
            'Deko entfernt',
            'Mobiliar zurückgeräumt',
            'Müll entsorgt',
            'Räumlichkeiten gereinigt',
            'Schlüssel zurückgegeben',
            'Schäden dokumentiert',
            'Endabnahme mit Location-Betreiber'
        ]
    },
    'notfall': {
        name: 'Notfall-Checkliste',
        items: [
            'Erste-Hilfe-Koffer vorhanden',
            'Sanitäter vor Ort',
            'Notausgänge gekennzeichnet',
            'Feuerlöscher geprüft',
            'Evakuierungsplan ausgehängt',
            'Notfallkontakte ausgedruckt',
            'Durchsagen vorbereitet',
            'Sammelplatz festgelegt'
        ]
    }
};

function getData(event) {
    if (!event.modules.checklists) {
        event.modules.checklists = { lists: [] };
    }
    return event.modules.checklists;
}

function save(event) {
    AppState.updateEvent(event.id, { modules: event.modules });
}

function getProgress(list) {
    const total = list.items.length;
    const done = list.items.filter(i => i.checked).length;
    return { done, total };
}

export default {
    id: 'checklists',
    label: 'Checklisten',

    render(container, event, level) {
        const data = getData(event);
        const lists = data.lists || [];

        const listsHtml = lists.length === 0
            ? emptyState('📋', 'Keine Checklisten', 'Erstelle eine neue Checkliste oder lade eine Vorlage.',
                `<button class="btn btn-primary" id="btn-new-checklist">${icon('plus')} Neue Checkliste</button>
                 <button class="btn btn-secondary ml-2" id="btn-load-template">${icon('list')} Vorlage laden</button>`)
            : lists.map(list => {
                const { done, total } = getProgress(list);
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                const itemsHtml = list.items.map((item, idx) => `
                    <div class="checklist-item">
                        <label class="flex items-center gap-4" style="flex:1; cursor:pointer;">
                            <input type="checkbox" ${item.checked ? 'checked' : ''}
                                data-list-id="${list.id}" data-item-idx="${idx}">
                            <span style="${item.checked ? 'text-decoration:line-through; opacity:0.6;' : ''}">${item.text}</span>
                        </label>
                        ${item.checkedAt ? `<span class="text-muted text-sm">${formatDate(item.checkedAt)}</span>` : ''}
                        <button class="btn btn-ghost btn-sm btn-delete-item" data-list-id="${list.id}" data-item-idx="${idx}" title="Entfernen">${icon('trash-2')}</button>
                    </div>
                `).join('');

                return `
                    <div class="card mb-4">
                        <div class="flex justify-between items-center mb-4">
                            <div>
                                <h3>${list.name}</h3>
                                <span class="text-muted text-sm">${done}/${total} erledigt</span>
                            </div>
                            <div class="flex gap-2">
                                <button class="btn btn-sm btn-secondary btn-add-item" data-list-id="${list.id}">${icon('plus')} Neuer Eintrag</button>
                                <button class="btn btn-sm btn-danger btn-delete-list" data-list-id="${list.id}" title="Liste löschen">${icon('trash-2')}</button>
                            </div>
                        </div>
                        <div style="background:var(--bg-tertiary,#e5e7eb);border-radius:4px;height:6px;margin-bottom:1rem;">
                            <div style="background:var(--color-primary,#6366f1);height:100%;border-radius:4px;width:${pct}%;transition:width .3s;"></div>
                        </div>
                        ${itemsHtml || '<p class="text-muted text-sm">Keine Einträge vorhanden.</p>'}
                    </div>
                `;
            }).join('');

        container.innerHTML = `
            ${sectionHeader('Checklisten', `${lists.length} Liste${lists.length !== 1 ? 'n' : ''}`,
                `<button class="btn btn-secondary" id="btn-load-template">${icon('list')} Vorlage laden</button>
                 <button class="btn btn-primary" id="btn-new-checklist">${icon('plus')} Neue Checkliste</button>`)}
            ${listsHtml}
        `;
    },

    init(container, event, level) {
        const data = getData(event);
        const rerender = () => { this.render(container, event, level); this.init(container, event, level); };

        // New checklist
        container.querySelectorAll('#btn-new-checklist').forEach(btn => {
            btn.addEventListener('click', () => {
                showModal('Neue Checkliste', `
                    <div class="form-group">
                        <label>Name der Checkliste</label>
                        <input type="text" class="form-control" id="modal-checklist-name" placeholder="z.B. Aufbau-Checkliste">
                    </div>
                `, (overlay) => {
                    const name = overlay.querySelector('#modal-checklist-name').value.trim();
                    if (!name) { showToast('Bitte einen Namen eingeben.', 'error'); return; }
                    data.lists.push({ id: generateItemId(), name, items: [] });
                    save(event);
                    showToast('Checkliste erstellt.');
                    rerender();
                });
            });
        });

        // Load template
        container.querySelectorAll('#btn-load-template').forEach(btn => {
            btn.addEventListener('click', () => {
                const optionsHtml = Object.entries(TEMPLATES).map(([key, tpl]) =>
                    `<button class="btn btn-secondary mb-2" style="display:block;width:100%;" data-tpl-key="${key}">${tpl.name} (${tpl.items.length} Einträge)</button>`
                ).join('');
                showModal('Vorlage laden', `
                    <p class="text-muted text-sm mb-4">Wähle eine Vorlage, um eine vorgefüllte Checkliste zu erstellen:</p>
                    ${optionsHtml}
                `, null);

                document.querySelectorAll('[data-tpl-key]').forEach(tplBtn => {
                    tplBtn.addEventListener('click', () => {
                        const key = tplBtn.getAttribute('data-tpl-key');
                        const tpl = TEMPLATES[key];
                        if (!tpl) return;
                        data.lists.push({
                            id: generateItemId(),
                            name: tpl.name,
                            items: tpl.items.map(text => ({ text, checked: false, checkedAt: null }))
                        });
                        save(event);
                        showToast(`Vorlage "${tpl.name}" geladen.`);
                        const overlay = document.querySelector('.modal-overlay');
                        if (overlay) { overlay.classList.remove('active'); setTimeout(() => overlay.remove(), 200); }
                        rerender();
                    });
                });
            });
        });

        // Toggle checkbox
        container.querySelectorAll('input[type="checkbox"][data-list-id]').forEach(cb => {
            cb.addEventListener('change', (e) => {
                const listId = e.target.getAttribute('data-list-id');
                const idx = parseInt(e.target.getAttribute('data-item-idx'));
                const list = data.lists.find(l => l.id === listId);
                if (!list || !list.items[idx]) return;
                list.items[idx].checked = e.target.checked;
                list.items[idx].checkedAt = e.target.checked ? new Date().toISOString().split('T')[0] : null;
                save(event);
                rerender();
            });
        });

        // Add item to list
        container.querySelectorAll('.btn-add-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const listId = btn.getAttribute('data-list-id');
                showModal('Neuer Eintrag', `
                    <div class="form-group">
                        <label>Beschreibung</label>
                        <input type="text" class="form-control" id="modal-item-text" placeholder="z.B. Technik-Check durchgeführt">
                    </div>
                `, (overlay) => {
                    const text = overlay.querySelector('#modal-item-text').value.trim();
                    if (!text) { showToast('Bitte einen Text eingeben.', 'error'); return; }
                    const list = data.lists.find(l => l.id === listId);
                    if (!list) return;
                    list.items.push({ text, checked: false, checkedAt: null });
                    save(event);
                    showToast('Eintrag hinzugefügt.');
                    rerender();
                });
            });
        });

        // Delete item
        container.querySelectorAll('.btn-delete-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const listId = btn.getAttribute('data-list-id');
                const idx = parseInt(btn.getAttribute('data-item-idx'));
                const list = data.lists.find(l => l.id === listId);
                if (!list) return;
                list.items.splice(idx, 1);
                save(event);
                showToast('Eintrag entfernt.');
                rerender();
            });
        });

        // Delete list
        container.querySelectorAll('.btn-delete-list').forEach(btn => {
            btn.addEventListener('click', () => {
                const listId = btn.getAttribute('data-list-id');
                data.lists = data.lists.filter(l => l.id !== listId);
                save(event);
                showToast('Checkliste gelöscht.');
                rerender();
            });
        });
    }
};
