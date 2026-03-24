/**
 * events.js – Event-Übersicht Modul
 * Event-Planer V3
 * Features: Event-Cards, Neues Event, Duplikat, Templates
 */

import AppState, { generateItemId, createDefaultEvent } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';

const EVENT_TYPES = ['Konferenz', 'Messe', 'Festival', 'Konzert', 'Internes Event', 'Workshop', 'Hochzeit', 'Vereinsfest', 'Sonstiges'];

// ---- EVENT-TEMPLATES ----
const EVENT_TEMPLATES = {
    'firmenevent': {
        label: 'Firmenevent / Weihnachtsfeier',
        description: '50-200 Pax, Indoor, Catering, Rahmenprogramm',
        icon: '🏢',
        data: {
            type: 'Internes Event', maxCapacity: 150,
            activeModules: { gastro: true, sponsoring: false, noShow: true, aussteller: false, foerderung: false, merch: false },
            tickets: [{ name: 'Mitarbeiter', price: 0, amount: 150, sold: 0 }],
            noShowRate: 5,
            locationCosts: 3000, techCosts: 2000, securityFix: 0, miscFix: 1500,
            cateringVarPerPax: 65, materialVarPerPax: 10, otherVarPerPax: 0,
            staff: [{ name: 'Eventmanagement', cost: 2000 }],
            marketing: [],
        },
        checklists: [{
            name: 'Firmenevent Planung', items: [
                'Location reservieren', 'Catering beauftragen', 'Einladungen versenden',
                'Programm/Agenda erstellen', 'Technik (Ton/Beamer) klären', 'Dekoration organisieren',
                'Anfahrt/Parken kommunizieren', 'Fotograf buchen', 'Geschenke/Goodie-Bags besorgen',
                'Feedback-Bogen vorbereiten'
            ]
        }],
        milestones: [
            { title: 'Location gebucht', type: 'Deadline', daysBeforeEvent: 90 },
            { title: 'Catering bestätigt', type: 'Deadline', daysBeforeEvent: 45 },
            { title: 'Einladungen versendet', type: 'Deadline', daysBeforeEvent: 30 },
            { title: 'Finale Teilnehmerzahl', type: 'Go/No-Go', daysBeforeEvent: 14 }
        ]
    },
    'festival': {
        label: 'Festival / Outdoor',
        description: '500+ Pax, Outdoor, Mehrere Bühnen, Genehmigungen',
        icon: '🎪',
        data: {
            type: 'Festival', maxCapacity: 2000,
            activeModules: { gastro: true, sponsoring: true, noShow: true, aussteller: true, foerderung: false, merch: true },
            tickets: [
                { name: 'Early Bird', price: 45, amount: 500, sold: 0 },
                { name: 'Regular', price: 65, amount: 1000, sold: 0 },
                { name: 'VIP', price: 120, amount: 200, sold: 0 }
            ],
            noShowRate: 8, gastroPerPax: 15, merchPerPax: 8, ausstellerTotal: 10000,
            locationCosts: 15000, techCosts: 40000, securityFix: 12000, miscFix: 8000,
            cateringVarPerPax: 0, materialVarPerPax: 5, otherVarPerPax: 3,
            staff: [
                { name: 'Projektleitung', cost: 8000 },
                { name: 'Bühnenmanagement', cost: 5000 },
                { name: 'Aufbau-Crew', cost: 10000 }
            ],
            marketing: [
                { name: 'Social Media', cost: 5000 },
                { name: 'Plakate & Flyer', cost: 3000 }
            ],
        },
        checklists: [{
            name: 'Festival Planung', items: [
                'Geländegenehmigung einholen', 'Lärmschutzgenehmigung', 'Sicherheitskonzept erstellen',
                'Sanitätsversorgung beauftragen', 'Toiletten/Sanitär bestellen', 'Absperrungen/Zäune',
                'Bühne(n) bestellen', 'PA-System & Monitore', 'Lichtdesign', 'Strom/Aggregate planen',
                'Catering/Foodtrucks anfragen', 'Getränkeversorgung', 'Müllentsorgung',
                'Parkplätze/Shuttle', 'Wetterschutz (Zelte/Planen)', 'Notfallplan erstellen',
                'Versicherungen abschließen', 'GEMA-Gebühren anmelden', 'Künstler-Rider prüfen'
            ]
        }],
        milestones: [
            { title: 'Gelände gesichert', type: 'Deadline', daysBeforeEvent: 180 },
            { title: 'Genehmigungen eingereicht', type: 'Genehmigung', daysBeforeEvent: 120 },
            { title: 'Line-up bestätigt', type: 'Go/No-Go', daysBeforeEvent: 90 },
            { title: 'Ticketverkauf Start', type: 'Deadline', daysBeforeEvent: 75 },
            { title: 'Sicherheitskonzept genehmigt', type: 'Genehmigung', daysBeforeEvent: 30 },
            { title: 'Aufbau beginnt', type: 'Liefertermin', daysBeforeEvent: 3 }
        ],
        genehmigungen: [
            { name: 'Veranstaltungsanzeige', authority: 'Ordnungsamt', status: 'Ausstehend' },
            { name: 'Lärmschutz / Sondernutzung', authority: 'Umweltamt', status: 'Ausstehend' },
            { name: 'Sicherheitskonzept', authority: 'Feuerwehr / Ordnungsamt', status: 'Ausstehend' },
            { name: 'Straßensperrung', authority: 'Straßenverkehrsamt', status: 'Ausstehend' },
            { name: 'Ausschankgenehmigung', authority: 'Ordnungsamt', status: 'Ausstehend' }
        ]
    },
    'konferenz': {
        label: 'Konferenz / Seminar',
        description: '100-500 Pax, Vorträge, Networking, Sponsoring',
        icon: '🎤',
        data: {
            type: 'Konferenz', maxCapacity: 300,
            activeModules: { gastro: true, sponsoring: true, noShow: true, aussteller: true, foerderung: false, merch: false },
            tickets: [
                { name: 'Early Bird', price: 199, amount: 80, sold: 0 },
                { name: 'Regular', price: 299, amount: 150, sold: 0 },
                { name: 'Studenten', price: 99, amount: 50, sold: 0 }
            ],
            noShowRate: 5, gastroPerPax: 35, ausstellerTotal: 15000,
            locationCosts: 12000, techCosts: 15000, securityFix: 3000, miscFix: 5000,
            cateringVarPerPax: 45, materialVarPerPax: 15, otherVarPerPax: 0,
            staff: [
                { name: 'Projektleitung', cost: 5000 },
                { name: 'Technik-Crew', cost: 4000 },
                { name: 'Hostessen/Einlass', cost: 3000 }
            ],
            marketing: [
                { name: 'Online Marketing', cost: 4000 },
                { name: 'PR & Medien', cost: 2000 }
            ],
        },
        checklists: [{
            name: 'Konferenz Planung', items: [
                'Location buchen', 'Speaker anfragen & bestätigen', 'Agenda/Programm erstellen',
                'Catering bestellen', 'Technik (Beamer, Mikros, Aufzeichnung)', 'Namensschilder drucken',
                'Teilnehmer-Bags packen', 'Sponsoren-Pakete finalisieren', 'Einladungen/Newsletter versenden',
                'Registrierung/Check-in vorbereiten', 'WLAN testen', 'Moderator briefen',
                'Feedback-Umfrage vorbereiten'
            ]
        }],
        milestones: [
            { title: 'Location gebucht', type: 'Deadline', daysBeforeEvent: 120 },
            { title: 'Speaker bestätigt', type: 'Go/No-Go', daysBeforeEvent: 60 },
            { title: 'Ticketverkauf gestartet', type: 'Deadline', daysBeforeEvent: 90 },
            { title: 'Drucksachen bestellt', type: 'Liefertermin', daysBeforeEvent: 14 }
        ]
    },
    'vereinsfest': {
        label: 'Vereinsfest / Dorffest',
        description: '100-500 Pax, Ehrenamtlich, kleines Budget',
        icon: '🎉',
        data: {
            type: 'Festival', maxCapacity: 400,
            activeModules: { gastro: true, sponsoring: true, noShow: false, aussteller: false, foerderung: true, merch: false },
            tickets: [{ name: 'Eintritt', price: 5, amount: 300, sold: 0 }],
            gastroPerPax: 10, foerderungTotal: 2000,
            locationCosts: 1000, techCosts: 3000, securityFix: 500, miscFix: 1000,
            cateringVarPerPax: 8, materialVarPerPax: 2, otherVarPerPax: 0,
            staff: [{ name: 'Helfer (ehrenamtlich)', cost: 0 }],
            marketing: [{ name: 'Plakate & Aushänge', cost: 300 }],
        },
        checklists: [{
            name: 'Vereinsfest Planung', items: [
                'Termin im Vereinskalender festlegen', 'Gelände/Halle reservieren',
                'Helfer einteilen', 'Getränke bestellen', 'Grillgut / Essen planen',
                'Musik / DJ organisieren', 'Veranstaltungsanzeige bei Gemeinde',
                'Tische & Bänke besorgen', 'Dekoration', 'Tombola / Programm vorbereiten',
                'Müllentsorgung klären', 'Erste-Hilfe-Set bereitstellen'
            ]
        }],
        milestones: [
            { title: 'Genehmigung Gemeinde', type: 'Genehmigung', daysBeforeEvent: 42 },
            { title: 'Helfer eingeteilt', type: 'Deadline', daysBeforeEvent: 14 },
            { title: 'Getränke bestellt', type: 'Liefertermin', daysBeforeEvent: 7 }
        ]
    },
    'hochzeit': {
        label: 'Hochzeit',
        description: '50-150 Gäste, Location, Catering, Dekoration',
        icon: '💒',
        data: {
            type: 'Sonstiges', maxCapacity: 120,
            activeModules: { gastro: true, sponsoring: false, noShow: true, aussteller: false, foerderung: false, merch: false },
            tickets: [{ name: 'Gäste', price: 0, amount: 100, sold: 0 }],
            noShowRate: 3,
            locationCosts: 5000, techCosts: 2000, securityFix: 0, miscFix: 3000,
            cateringVarPerPax: 85, materialVarPerPax: 20, otherVarPerPax: 0,
            staff: [
                { name: 'Wedding Planner', cost: 3000 },
                { name: 'Fotograf', cost: 2000 },
                { name: 'DJ / Band', cost: 2500 }
            ],
            marketing: [],
        },
        checklists: [{
            name: 'Hochzeit Planung', items: [
                'Location besichtigen & buchen', 'Caterer auswählen', 'Fotograf buchen',
                'DJ oder Band buchen', 'Florist beauftragen', 'Save-the-Date versenden',
                'Einladungen drucken & versenden', 'Sitzordnung erstellen', 'Menü festlegen',
                'Torte bestellen', 'Dekoration planen', 'Ablaufplan erstellen',
                'Trauzeugen briefen', 'Ringe besorgen', 'Brautkleid/Anzug Anprobe',
                'RSVPs nachfassen', 'Tischkarten drucken', 'Gastgeschenke besorgen'
            ]
        }],
        milestones: [
            { title: 'Location gebucht', type: 'Deadline', daysBeforeEvent: 365 },
            { title: 'Save-the-Date versendet', type: 'Deadline', daysBeforeEvent: 180 },
            { title: 'Einladungen versendet', type: 'Deadline', daysBeforeEvent: 90 },
            { title: 'RSVP-Frist', type: 'Deadline', daysBeforeEvent: 30 },
            { title: 'Finale Gästeliste an Caterer', type: 'Deadline', daysBeforeEvent: 14 }
        ]
    },
    'konzert': {
        label: 'Konzert / Club-Event',
        description: '100-1000 Pax, Ticketing, Technik-lastig',
        icon: '🎵',
        data: {
            type: 'Konzert', maxCapacity: 500,
            activeModules: { gastro: true, sponsoring: false, noShow: true, aussteller: false, foerderung: false, merch: true },
            tickets: [
                { name: 'Vorverkauf', price: 25, amount: 350, sold: 0 },
                { name: 'Abendkasse', price: 30, amount: 100, sold: 0 },
                { name: 'VIP', price: 60, amount: 50, sold: 0 }
            ],
            noShowRate: 10, gastroPerPax: 12, merchPerPax: 5,
            locationCosts: 5000, techCosts: 15000, securityFix: 4000, miscFix: 2000,
            cateringVarPerPax: 0, materialVarPerPax: 2, otherVarPerPax: 0,
            staff: [
                { name: 'Tontechnik', cost: 3000 },
                { name: 'Lichttechnik', cost: 2000 },
                { name: 'Stagehand / Bühnentechnik', cost: 2000 }
            ],
            marketing: [
                { name: 'Social Media Ads', cost: 2000 },
                { name: 'Plakate', cost: 500 }
            ],
        },
        checklists: [{
            name: 'Konzert Planung', items: [
                'Venue buchen', 'Künstler buchen & Vertrag', 'Rider prüfen (Technik + Hospitality)',
                'PA-System planen', 'Lichtdesign', 'Bühne/Backline', 'Security beauftragen',
                'GEMA anmelden', 'Ticketing einrichten', 'Vorverkauf starten',
                'Promotion starten', 'Einlass-Ablauf planen', 'Notausgang-Check',
                'Soundcheck Zeitfenster', 'Abendkasse vorbereiten'
            ]
        }],
        milestones: [
            { title: 'Künstler bestätigt', type: 'Go/No-Go', daysBeforeEvent: 90 },
            { title: 'Vorverkauf startet', type: 'Deadline', daysBeforeEvent: 60 },
            { title: 'Technik-Rider bestätigt', type: 'Deadline', daysBeforeEvent: 14 },
            { title: 'Soundcheck', type: 'Deadline', daysBeforeEvent: 0 }
        ]
    }
};

function typeIcon(type) {
    const map = {
        'Konferenz': 'users', 'Messe': 'grid', 'Festival': 'activity',
        'Konzert': 'play', 'Internes Event': 'home', 'Workshop': 'cpu',
        'Hochzeit': 'flag', 'Vereinsfest': 'flag', 'Sonstiges': 'flag'
    };
    return icon(map[type] || 'flag', 'event-type-icon');
}

export { EVENT_TEMPLATES };

export function applyTemplate(event, templateKey) {
    const tpl = EVENT_TEMPLATES[templateKey];
    if (!tpl) return;

    // Apply base data
    Object.assign(event, { ...tpl.data });
    // Fix arrays – need fresh IDs
    event.tickets = (tpl.data.tickets || []).map(t => ({ id: generateItemId(), ...t }));
    event.sponsors = (tpl.data.sponsors || []).map(s => ({ id: generateItemId(), ...s }));
    event.staff = (tpl.data.staff || []).map(s => ({ id: generateItemId(), ...s }));
    event.marketing = (tpl.data.marketing || []).map(m => ({ id: generateItemId(), ...m }));

    // Apply checklists
    if (tpl.checklists) {
        event.modules.checklists.lists = tpl.checklists.map(cl => ({
            id: generateItemId(),
            name: cl.name,
            items: cl.items.map(text => ({ text, checked: false, checkedAt: null }))
        }));
    }

    // Apply milestones (relative to event date)
    if (tpl.milestones && event.date) {
        const eventDate = new Date(event.date);
        event.modules.milestones.items = tpl.milestones.map(m => {
            const msDate = new Date(eventDate);
            msDate.setDate(msDate.getDate() - (m.daysBeforeEvent || 0));
            return {
                id: generateItemId(),
                title: m.title,
                date: msDate.toISOString().split('T')[0],
                type: m.type || 'Deadline',
                status: 'offen',
                critical: (m.type === 'Go/No-Go')
            };
        });
    }

    // Apply genehmigungen
    if (tpl.genehmigungen) {
        event.modules.genehmigungen.items = tpl.genehmigungen.map(g => ({
            id: generateItemId(),
            name: g.name,
            authority: g.authority,
            deadline: '',
            contact: '',
            status: g.status || 'Ausstehend'
        }));
    }
}

function duplicateEvent(sourceEvt) {
    const newEvt = JSON.parse(JSON.stringify(sourceEvt));
    newEvt.id = 'evt-' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36).substr(-4);
    newEvt.name = sourceEvt.name + ' (Kopie)';
    newEvt.status = 'Entwurf';
    newEvt.createdAt = new Date().toISOString().split('T')[0];
    newEvt.lastModified = new Date().toISOString().split('T')[0];
    // Reset sold tickets
    newEvt.tickets.forEach(t => { t.id = generateItemId(); t.sold = 0; });
    newEvt.sponsors.forEach(s => { s.id = generateItemId(); s.confirmed = false; });
    // Reset task statuses
    if (newEvt.modules?.tasks?.items) {
        newEvt.modules.tasks.items.forEach(t => { t.id = generateItemId(); t.status = 'todo'; });
    }
    // Reset checklists
    if (newEvt.modules?.checklists?.lists) {
        newEvt.modules.checklists.lists.forEach(l => {
            l.id = generateItemId();
            l.items.forEach(i => { i.checked = false; i.checkedAt = null; });
        });
    }
    return newEvt;
}

export default {
    id: 'events',
    label: 'Events',

    render(container, event, level) {
        const events = AppState.events || [];

        const eventCards = events.map(evt => {
            const totalTickets = sumArray(evt.tickets, 'amount');
            const soldTickets = sumArray(evt.tickets, 'sold');
            return `
                <div class="card event-card" data-event-id="${evt.id}" style="cursor:pointer">
                    <div class="flex justify-between items-center mb-4">
                        ${typeIcon(evt.type)}
                        <div class="flex gap-2 items-center">
                            ${statusBadge(evt.status)}
                            <button class="btn btn-ghost btn-sm btn-duplicate" data-event-id="${evt.id}" title="Event duplizieren" style="padding:2px 6px;">📋</button>
                            <button class="btn btn-ghost btn-sm btn-delete-event" data-event-id="${evt.id}" title="Event löschen" style="padding:2px 6px;">×</button>
                        </div>
                    </div>
                    <h3>${evt.name}</h3>
                    <p class="text-muted text-sm">${evt.type}</p>
                    <p class="text-sm mt-4">${icon('calendar', 'inline-icon')} ${formatDate(evt.date) || 'Kein Datum'}</p>
                    <div class="flex justify-between items-center mt-4">
                        <span class="text-sm">${icon('users', 'inline-icon')} ${soldTickets} / ${evt.maxCapacity || totalTickets}</span>
                        <span class="text-sm text-muted">${totalTickets} Tickets</span>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            ${sectionHeader('Meine Events', `${events.length} Event${events.length !== 1 ? 's' : ''} vorhanden`,
                '<button class="btn btn-primary" id="btn-new-event">+ Neues Event</button>')}
            <div class="events-grid">
                ${eventCards}
            </div>
        `;
    },

    init(container, event, level) {
        const self = this;

        // Click on event card (but not on buttons inside)
        container.querySelectorAll('.event-card[data-event-id]').forEach(card => {
            card.addEventListener('click', (e) => {
                if (e.target.closest('.btn-duplicate') || e.target.closest('.btn-delete-event')) return;
                const id = card.getAttribute('data-event-id');
                AppState.setActiveEvent(id);
                window.location.hash = '#dashboard';
            });
        });

        // Duplicate buttons
        container.querySelectorAll('.btn-duplicate').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const sourceEvt = AppState.events.find(ev => ev.id === btn.dataset.eventId);
                if (!sourceEvt) return;
                const newEvt = duplicateEvent(sourceEvt);
                AppState.addEvent(newEvt);
                showToast(`"${newEvt.name}" erstellt`);
                self.render(container, event, level);
                self.init(container, event, level);
            });
        });

        // Delete buttons
        container.querySelectorAll('.btn-delete-event').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const evtId = btn.dataset.eventId;
                const evt = AppState.events.find(ev => ev.id === evtId);
                if (!evt) return;
                if (!confirm(`"${evt.name}" wirklich löschen?`)) return;
                AppState.deleteEvent(evtId);
                showToast('Event gelöscht');
                self.render(container, event, level);
                self.init(container, event, level);
            });
        });

        // New event button – shows template selection
        container.querySelector('#btn-new-event')?.addEventListener('click', () => {
            const templateCards = Object.entries(EVENT_TEMPLATES).map(([key, tpl]) => `
                <div class="card" style="cursor:pointer;padding:16px;margin-bottom:8px;border:2px solid var(--border);transition:all 0.2s;"
                     data-template="${key}" class="template-card">
                    <div class="flex items-center gap-4">
                        <span style="font-size:1.8rem;">${tpl.icon}</span>
                        <div>
                            <strong>${tpl.label}</strong>
                            <p class="text-sm text-muted">${tpl.description}</p>
                        </div>
                    </div>
                </div>
            `).join('');

            showModal('Neues Event erstellen', `
                <div class="form-group">
                    <label>Eventname</label>
                    <input type="text" class="form-control" id="modal-evt-name" placeholder="z.B. Sommerfest 2026">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Datum</label>
                        <input type="date" class="form-control" id="modal-evt-date">
                    </div>
                    <div class="form-group">
                        <label>Max. Teilnehmer</label>
                        <input type="number" class="form-control" id="modal-evt-capacity" value="200" min="1">
                    </div>
                </div>

                <hr style="margin:16px 0;border:none;border-top:1px solid var(--border);">

                <label style="font-weight:600;margin-bottom:12px;display:block;">Vorlage wählen (optional)</label>
                <div id="template-list">
                    <div class="card" style="cursor:pointer;padding:16px;margin-bottom:8px;border:2px solid var(--border);" data-template="none">
                        <div class="flex items-center gap-4">
                            <span style="font-size:1.8rem;">📝</span>
                            <div><strong>Leeres Event</strong><p class="text-sm text-muted">Ohne Vorlage starten</p></div>
                        </div>
                    </div>
                    ${templateCards}
                </div>
            `, (overlay) => {
                const name = overlay.querySelector('#modal-evt-name').value.trim() || 'Neues Event';
                const date = overlay.querySelector('#modal-evt-date').value;
                const capacity = parseInt(overlay.querySelector('#modal-evt-capacity').value) || 200;
                const selectedTemplate = overlay.querySelector('.template-selected')?.dataset.template || 'none';

                const newEvt = createDefaultEvent(name);
                newEvt.date = date;
                newEvt.maxCapacity = capacity;

                if (selectedTemplate !== 'none') {
                    applyTemplate(newEvt, selectedTemplate);
                    // Keep user-specified values
                    newEvt.name = name;
                    newEvt.date = date;
                    if (capacity !== 200) newEvt.maxCapacity = capacity;
                }

                AppState.addEvent(newEvt);
                AppState.setActiveEvent(newEvt.id);
                showToast(`"${name}" erstellt${selectedTemplate !== 'none' ? ' (mit Vorlage)' : ''}!`);
                window.location.hash = '#dashboard';
            });

            // Template selection highlighting
            setTimeout(() => {
                const templateItems = document.querySelectorAll('#template-list > .card');
                // Default select "none"
                templateItems[0]?.classList.add('template-selected');
                templateItems[0]?.style.setProperty('border-color', 'var(--primary)');

                templateItems.forEach(item => {
                    item.addEventListener('click', () => {
                        templateItems.forEach(i => {
                            i.classList.remove('template-selected');
                            i.style.borderColor = 'var(--border)';
                        });
                        item.classList.add('template-selected');
                        item.style.borderColor = 'var(--primary)';
                    });
                });
            }, 50);
        });
    }
};
