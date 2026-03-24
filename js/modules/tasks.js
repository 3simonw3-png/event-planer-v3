/**
 * tasks.js – Aufgabenverwaltung Modul (Kanban + Liste)
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';

const STATUS_COLUMNS = [
    { key: 'todo', label: 'Offen' },
    { key: 'in-progress', label: 'In Bearbeitung' },
    { key: 'done', label: 'Erledigt' },
    { key: 'blocked', label: 'Blockiert' }
];

const PRIORITIES = [
    { value: 'high', label: 'Hoch' },
    { value: 'medium', label: 'Mittel' },
    { value: 'low', label: 'Niedrig' }
];

const STATUS_OPTIONS = STATUS_COLUMNS.map(s => ({ value: s.key, label: s.label }));

function priorityDot(priority) {
    const colors = { high: '#ef4444', medium: '#f59e0b', low: '#22c55e' };
    return `<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${colors[priority] || colors.medium};"></span>`;
}

function priorityLabel(priority) {
    const map = { high: 'Hoch', medium: 'Mittel', low: 'Niedrig' };
    return map[priority] || 'Mittel';
}

function statusLabel(status) {
    const found = STATUS_COLUMNS.find(s => s.key === status);
    return found ? found.label : status;
}

function ensureTasksModule(event) {
    if (!event.modules) event.modules = {};
    if (!event.modules.tasks) event.modules.tasks = { items: [] };
    if (!event.modules.tasks.items) event.modules.tasks.items = [];
}

function isOverdue(deadline) {
    if (!deadline) return false;
    return new Date(deadline) < new Date(new Date().toISOString().split('T')[0]);
}

let activeView = 'kanban';

export default {
    id: 'tasks',
    label: 'Aufgaben',

    render(container, event, level) {
        if (!event) {
            container.innerHTML = emptyState(icon('check-square'), 'Kein Event ausgewählt', 'Bitte wähle zuerst ein Event aus.', `<a href="#events" class="btn btn-primary">Zur Übersicht</a>`);
            return;
        }

        ensureTasksModule(event);
        const tasks = event.modules.tasks.items;

        const kanbanHtml = renderKanban(tasks);
        const listHtml = renderList(tasks);

        container.innerHTML = `
            ${sectionHeader('Aufgaben', `${tasks.length} Aufgabe${tasks.length !== 1 ? 'n' : ''}`, `<button class="btn btn-primary" id="btn-new-task">${icon('plus', 'inline-icon')} Neue Aufgabe</button>`)}

            <div class="tabs mb-4">
                <button class="tab ${activeView === 'kanban' ? 'active' : ''}" data-view="kanban">Kanban</button>
                <button class="tab ${activeView === 'list' ? 'active' : ''}" data-view="list">Liste</button>
            </div>

            <div id="view-kanban" class="${activeView === 'kanban' ? '' : 'hidden'}">
                ${kanbanHtml}
            </div>

            <div id="view-list" class="${activeView === 'list' ? '' : 'hidden'}">
                ${listHtml}
            </div>
        `;
    },

    init(container, event, level) {
        if (!event) return;
        ensureTasksModule(event);

        const rerender = () => {
            this.render(container, event, level);
            this.init(container, event, level);
        };

        // Tab switching
        container.querySelectorAll('.tab[data-view]').forEach(tab => {
            tab.addEventListener('click', () => {
                activeView = tab.getAttribute('data-view');
                container.querySelector('#view-kanban').classList.toggle('hidden', activeView !== 'kanban');
                container.querySelector('#view-list').classList.toggle('hidden', activeView !== 'list');
                container.querySelectorAll('.tab[data-view]').forEach(t => t.classList.toggle('active', t.getAttribute('data-view') === activeView));
            });
        });

        // New task
        container.querySelector('#btn-new-task')?.addEventListener('click', () => {
            openTaskModal(null, (task) => {
                event.modules.tasks.items.push(task);
                AppState.save();
                showToast('Aufgabe erstellt');
                rerender();
            });
        });

        // Click on kanban card or list row to edit
        container.querySelectorAll('.kanban-card[data-task-id], .task-row[data-task-id]').forEach(el => {
            el.addEventListener('click', () => {
                const id = el.getAttribute('data-task-id');
                const task = event.modules.tasks.items.find(t => t.id === id);
                if (!task) return;
                openTaskModal(task, (updated) => {
                    Object.assign(task, updated);
                    AppState.save();
                    showToast('Aufgabe aktualisiert');
                    rerender();
                }, () => {
                    // Delete callback
                    event.modules.tasks.items = event.modules.tasks.items.filter(t => t.id !== id);
                    AppState.save();
                    showToast('Aufgabe gelöscht');
                    rerender();
                });
            });
        });
    }
};

function renderKanban(tasks) {
    const columns = STATUS_COLUMNS.map(col => {
        const colTasks = tasks.filter(t => t.status === col.key);
        const cards = colTasks.map(t => `
            <div class="kanban-card" data-task-id="${t.id}" style="cursor:pointer">
                <div class="flex justify-between items-center">
                    <span class="text-sm" style="font-weight:600">${t.title}</span>
                    ${priorityDot(t.priority)}
                </div>
                ${t.assignee ? `<p class="text-sm text-muted mt-4">${icon('user-check', 'inline-icon')} ${t.assignee}</p>` : ''}
                ${t.deadline ? `<p class="text-sm ${isOverdue(t.deadline) && t.status !== 'done' ? 'text-red' : 'text-muted'} mt-4">${icon('calendar', 'inline-icon')} ${formatDate(t.deadline)}</p>` : ''}
            </div>
        `).join('');

        return `
            <div class="kanban-column">
                <div class="flex justify-between items-center mb-4">
                    <h4>${col.label}</h4>
                    <span class="badge">${colTasks.length}</span>
                </div>
                ${cards || `<p class="text-sm text-muted" style="text-align:center; padding:1rem;">Keine Aufgaben</p>`}
            </div>
        `;
    }).join('');

    return `<div class="kanban-board">${columns}</div>`;
}

function renderList(tasks) {
    if (tasks.length === 0) {
        return emptyState(icon('check-square'), 'Keine Aufgaben', 'Erstelle deine erste Aufgabe.');
    }

    const rows = tasks.map(t => `
        <tr class="task-row" data-task-id="${t.id}" style="cursor:pointer">
            <td>${t.title}</td>
            <td>${statusBadge(t.status)}</td>
            <td>${priorityDot(t.priority)} ${priorityLabel(t.priority)}</td>
            <td>${t.assignee || '–'}</td>
            <td class="${isOverdue(t.deadline) && t.status !== 'done' ? 'text-red' : ''}">${formatDate(t.deadline)}</td>
        </tr>
    `).join('');

    return `
        <div class="card">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Titel</th>
                        <th>Status</th>
                        <th>Priorität</th>
                        <th>Zuständig</th>
                        <th>Frist</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

function openTaskModal(existing, onSave, onDelete) {
    const isEdit = !!existing;
    const task = existing || { id: '', title: '', description: '', status: 'todo', assignee: '', deadline: '', priority: 'medium' };

    const html = `
        <div class="form-group">
            <label>Titel</label>
            <input type="text" class="form-control" id="modal-task-title" value="${task.title || ''}" placeholder="Aufgabentitel" />
        </div>
        <div class="form-group">
            <label>Beschreibung</label>
            <textarea class="form-control" id="modal-task-desc" rows="3" placeholder="Optionale Beschreibung...">${task.description || ''}</textarea>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Status</label>
                <select class="form-control" id="modal-task-status">
                    ${STATUS_OPTIONS.map(s => `<option value="${s.value}" ${task.status === s.value ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Priorität</label>
                <select class="form-control" id="modal-task-priority">
                    ${PRIORITIES.map(p => `<option value="${p.value}" ${task.priority === p.value ? 'selected' : ''}>${p.label}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Zuständig</label>
                <input type="text" class="form-control" id="modal-task-assignee" value="${task.assignee || ''}" placeholder="Name" />
            </div>
            <div class="form-group">
                <label>Frist</label>
                <input type="date" class="form-control" id="modal-task-deadline" value="${task.deadline || ''}" />
            </div>
        </div>
        ${isEdit ? `<div class="mt-4"><button class="btn btn-danger btn-sm" id="modal-task-delete">${icon('trash-2', 'inline-icon')} Aufgabe löschen</button></div>` : ''}
    `;

    const overlay = showModal(isEdit ? 'Aufgabe bearbeiten' : 'Neue Aufgabe', html, (ov) => {
        const result = {
            id: task.id || generateItemId(),
            title: ov.querySelector('#modal-task-title').value.trim() || 'Unbenannte Aufgabe',
            description: ov.querySelector('#modal-task-desc').value.trim(),
            status: ov.querySelector('#modal-task-status').value,
            priority: ov.querySelector('#modal-task-priority').value,
            assignee: ov.querySelector('#modal-task-assignee').value.trim(),
            deadline: ov.querySelector('#modal-task-deadline').value
        };
        onSave(result);
    });

    // Delete button inside modal
    if (isEdit && onDelete) {
        const deleteBtn = overlay.querySelector('#modal-task-delete');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => {
                overlay.classList.remove('active');
                setTimeout(() => overlay.remove(), 200);
                onDelete();
            });
        }
    }
}
