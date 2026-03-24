/**
 * milestones.js – Meilenstein-Planungs-Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, priorityBadge, icon } from '../ui.js';
import { getLinkedMilestones } from '../interconnections.js';

const TYPES = ['Deadline', 'Go/No-Go', 'Genehmigung', 'Liefertermin', 'Sonstiges'];
const STATUSES = ['offen', 'erledigt', 'überfällig'];

function getData(event) {
    if (!event.modules.milestones) {
        event.modules.milestones = { items: [] };
    }
    return event.modules.milestones;
}

function save(event) {
    AppState.updateEvent(event.id, { modules: event.modules });
}

function isOverdue(item) {
    if (item.status === 'erledigt') return false;
    if (!item.date) return false;
    const today = new Date().toISOString().split('T')[0];
    return item.date < today;
}

function getNextMilestone(items) {
    const today = new Date().toISOString().split('T')[0];
    const upcoming = items
        .filter(i => i.status !== 'erledigt' && i.date && i.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date));
    return upcoming.length > 0 ? upcoming[0] : null;
}

export default {
    id: 'milestones',
    label: 'Meilensteine',

    render(container, event, level) {
        const data = getData(event);
        const items = data.items || [];

        // Auto-mark overdue
        items.forEach(item => {
            if (isOverdue(item) && item.status === 'offen') {
                item.status = 'überfällig';
            }
        });

        const total = items.length;
        const done = items.filter(i => i.status === 'erledigt').length;
        const overdue = items.filter(i => isOverdue(i)).length;
        const next = getNextMilestone(items);

        const sortedItems = [...items].sort((a, b) => {
            if (!a.date && !b.date) return 0;
            if (!a.date) return 1;
            if (!b.date) return -1;
            return a.date.localeCompare(b.date);
        });

        const timelineHtml = sortedItems.length === 0
            ? emptyState('🏁', 'Keine Meilensteine', 'Erstelle deinen ersten Meilenstein, um den Fortschritt zu verfolgen.',
                `<button class="btn btn-primary" id="btn-new-milestone">${icon('plus')} Neuer Meilenstein</button>`)
            : `<div class="timeline">
                ${sortedItems.map(item => {
                    const overdueCls = isOverdue(item) ? 'overdue' : '';
                    const dotColor = item.status === 'erledigt' ? 'style="background:var(--color-primary,#22c55e);"'
                        : isOverdue(item) ? 'style="background:#ef4444;"'
                        : item.critical ? 'style="background:#f59e0b;"'
                        : '';
                    return `
                        <div class="timeline-item ${overdueCls}">
                            <div class="timeline-dot" ${dotColor}></div>
                            <div class="timeline-date">${formatDate(item.date)}</div>
                            <div class="timeline-title">
                                <div class="flex justify-between items-center">
                                    <div>
                                        <strong>${item.title}</strong>
                                        ${item.critical ? '<span class="badge badge-warning" style="margin-left:0.5rem;">Kritisch</span>' : ''}
                                    </div>
                                    <div class="flex gap-2 items-center">
                                        <span class="badge badge-info">${item.type || 'Sonstiges'}</span>
                                        ${statusBadge(item.status)}
                                        <select class="form-control btn-sm" data-milestone-id="${item.id}" data-action="status" style="width:auto;padding:0.25rem 0.5rem;">
                                            ${STATUSES.map(s => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`).join('')}
                                        </select>
                                        <button class="btn btn-ghost btn-sm btn-delete-milestone" data-milestone-id="${item.id}" title="Löschen">${icon('trash-2')}</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
               </div>`;

        container.innerHTML = `
            ${sectionHeader('Meilensteine', '',
                `<button class="btn btn-primary" id="btn-new-milestone">${icon('plus')} Neuer Meilenstein</button>`)}

            <div class="grid-3 mb-4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;">
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Gesamt</div>
                    <div style="font-size:1.5rem;font-weight:700;">${total}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Erledigt</div>
                    <div style="font-size:1.5rem;font-weight:700;color:#22c55e;">${done}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Überfällig</div>
                    <div style="font-size:1.5rem;font-weight:700;color:#ef4444;">${overdue}</div>
                </div>
                <div class="card" style="text-align:center;">
                    <div class="text-muted text-sm">Nächster Meilenstein</div>
                    <div style="font-size:0.9rem;font-weight:600;">${next ? `${next.title} (${formatDate(next.date)})` : '–'}</div>
                </div>
            </div>

            ${timelineHtml}

            ${(() => {
                const linked = getLinkedMilestones(event);
                if (linked.length === 0) return '';
                return `
                <div class="card mt-4" style="border-left:4px solid var(--info);">
                    <h3>Automatische Termine aus anderen Modulen</h3>
                    <p class="text-sm text-muted mb-4">Diese Fristen werden automatisch aus Genehmigungen und Verträgen übernommen.</p>
                    <table class="data-table">
                        <thead><tr><th>Quelle</th><th>Titel</th><th>Datum</th><th>Status</th></tr></thead>
                        <tbody>
                            ${linked.map(l => `
                                <tr${l.status === 'überfällig' ? ' style="background:var(--danger-bg);"' : ''}>
                                    <td><span class="badge badge-secondary">${l.sourceLabel}</span></td>
                                    <td>${l.title}</td>
                                    <td>${formatDate(l.date)}</td>
                                    <td>${statusBadge(l.status)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>`;
            })()}
        `;
    },

    init(container, event, level) {
        const data = getData(event);
        const rerender = () => { this.render(container, event, level); this.init(container, event, level); };

        // New milestone
        container.querySelectorAll('#btn-new-milestone').forEach(btn => {
            btn.addEventListener('click', () => {
                const typesOptions = TYPES.map(t => `<option value="${t}">${t}</option>`).join('');
                showModal('Neuer Meilenstein', `
                    <div class="form-group">
                        <label>Titel</label>
                        <input type="text" class="form-control" id="modal-ms-title" placeholder="z.B. Deadline Genehmigung">
                    </div>
                    <div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">
                        <div class="form-group">
                            <label>Datum</label>
                            <input type="date" class="form-control" id="modal-ms-date">
                        </div>
                        <div class="form-group">
                            <label>Typ</label>
                            <select class="form-control" id="modal-ms-type">${typesOptions}</select>
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="flex items-center gap-4" style="cursor:pointer;">
                            <input type="checkbox" id="modal-ms-critical">
                            <span>Kritischer Meilenstein</span>
                        </label>
                    </div>
                `, (overlay) => {
                    const title = overlay.querySelector('#modal-ms-title').value.trim();
                    const date = overlay.querySelector('#modal-ms-date').value;
                    const type = overlay.querySelector('#modal-ms-type').value;
                    const critical = overlay.querySelector('#modal-ms-critical').checked;
                    if (!title) { showToast('Bitte einen Titel eingeben.', 'error'); return; }
                    data.items.push({
                        id: generateItemId(),
                        title,
                        date,
                        type,
                        status: 'offen',
                        critical
                    });
                    save(event);
                    showToast('Meilenstein erstellt.');
                    rerender();
                });
            });
        });

        // Status change
        container.querySelectorAll('select[data-action="status"]').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const msId = e.target.getAttribute('data-milestone-id');
                const item = data.items.find(i => i.id === msId);
                if (!item) return;
                item.status = e.target.value;
                save(event);
                rerender();
            });
        });

        // Delete milestone
        container.querySelectorAll('.btn-delete-milestone').forEach(btn => {
            btn.addEventListener('click', () => {
                const msId = btn.getAttribute('data-milestone-id');
                data.items = data.items.filter(i => i.id !== msId);
                save(event);
                showToast('Meilenstein entfernt.');
                rerender();
            });
        });
    }
};
