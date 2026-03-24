/**
 * state.js – Zentraler State-Store mit localStorage-Persistenz
 * Event-Planer V3
 */

const STORAGE_KEY = 'eventPlanerV3';

// Unique ID Generator
export function generateId() {
    return 'evt-' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36).substr(-4);
}

export function generateItemId() {
    return Math.random().toString(36).substr(2, 9);
}

// ---- Default Event Template ----
export function createDefaultEvent(name = 'Neues Event') {
    return {
        id: generateId(),
        name,
        type: 'Konferenz',
        date: '',
        status: 'Entwurf',
        createdAt: new Date().toISOString().split('T')[0],
        lastModified: new Date().toISOString().split('T')[0],
        maxCapacity: 200,
        targetUtilization: 80,

        // Modul-Toggles
        activeModules: {
            gastro: false,
            sponsoring: false,
            noShow: false,
            aussteller: false,
            foerderung: false,
            merch: false
        },

        // Ticketing
        tickets: [
            { id: generateItemId(), name: 'Standard', price: 0, amount: 0, sold: 0 }
        ],
        noShowRate: 0,

        // Erlöse
        sponsors: [],
        gastroPerPax: 0,
        foerderungTotal: 0,
        ausstellerTotal: 0,
        merchPerPax: 0,

        // Fixkosten
        locationCosts: 0,
        techCosts: 0,
        staff: [],
        marketing: [],
        securityFix: 0,
        miscFix: 0,

        // Variable Kosten
        cateringVarPerPax: 0,
        materialVarPerPax: 0,
        otherVarPerPax: 0,

        // Computed Cache
        computed: {},

        // Module Data
        modules: {
            budget: { transactions: [] },
            tasks: { items: [] },
            checklists: { lists: [] },
            venue: {
                venueName: '', address: '', contactPerson: '', contactPhone: '', contactEmail: '',
                capacity: 0, area: '', ceilingHeight: '', accessInfo: '',
                infrastructure: {
                    strom: false, wasser: false, internet: false, laderampe: false,
                    parkplaetze: false, barrierefreiheit: false, fluchtwege: false,
                    sanitaer: false, kuechenbereich: false, lagerraum: false
                },
                notes: ''
            },
            runsheet: { entries: [] },
            milestones: { items: [] },
            dienstleister: { contacts: [] },
            crew: { shifts: [] },
            genehmigungen: { items: [] },
            ticketing: { contingents: [] },
            sponsoring: { packages: [] },
            technik: {
                gewerke: {
                    rigging: { equipment: [], notes: '' },
                    audio: { equipment: [], notes: '' },
                    licht: { equipment: [], notes: '' },
                    video: { equipment: [], notes: '' },
                    buehne: { equipment: [], notes: '' }
                }
            },
            strom: { consumers: [], aggregatType: 'hausanschluss', reservePercent: 20 },
            equipment: { items: [] },
            risiko: { risks: [] },
            sicherheit: {
                maxPersonen: 0, fluchtwegBreite: 0, sanitaeterAnzahl: 0,
                securityAnzahl: 0, notfallkontakte: [], notes: ''
            },
            vertraege: { contracts: [] },
            kommunikation: { updates: [] },
            gaeste: { guests: [] },
            rigging: { plans: [] }
        }
    };
}

// ---- Demo Events ----
function createDemoEvents() {
    const evt1 = createDefaultEvent('Business-Konferenz 2026');
    Object.assign(evt1, {
        id: 'evt-demo-1',
        type: 'Konferenz',
        date: '2026-05-15',
        status: 'In Planung',
        maxCapacity: 500,
        activeModules: { gastro: true, sponsoring: true, noShow: false, aussteller: true, foerderung: false, merch: false },
        tickets: [
            { id: generateItemId(), name: 'Early Bird', price: 350, amount: 100, sold: 100 },
            { id: generateItemId(), name: 'Regular', price: 450, amount: 200, sold: 50 },
            { id: generateItemId(), name: 'VIP', price: 800, amount: 50, sold: 10 },
            { id: generateItemId(), name: 'Studenten', price: 150, amount: 50, sold: 0 }
        ],
        sponsors: [
            { id: generateItemId(), name: 'Hauptsponsor Platin', value: 30000, confirmed: true },
            { id: generateItemId(), name: 'Gold-Pakete (2x)', value: 15000, confirmed: false },
            { id: generateItemId(), name: 'Bronze-Sponsoren (5x)', value: 10000, confirmed: false }
        ],
        gastroPerPax: 35,
        ausstellerTotal: 15000,
        locationCosts: 25000,
        techCosts: 35000,
        staff: [
            { id: generateItemId(), name: 'Projektleitung', cost: 6000 },
            { id: generateItemId(), name: 'Technik-Crew', cost: 5000 },
            { id: generateItemId(), name: 'Hostessen/Einlass', cost: 4000 }
        ],
        marketing: [
            { id: generateItemId(), name: 'Social Media Ads', cost: 5000 },
            { id: generateItemId(), name: 'Print & Flyer', cost: 3000 },
            { id: generateItemId(), name: 'PR-Agentur', cost: 4000 }
        ],
        securityFix: 5000,
        miscFix: 8000,
        cateringVarPerPax: 45,
        materialVarPerPax: 15
    });

    // Add some demo tasks
    evt1.modules.tasks.items = [
        { id: generateItemId(), title: 'Location besichtigen', status: 'done', assignee: 'Maria', deadline: '2026-03-01', priority: 'high', description: '' },
        { id: generateItemId(), title: 'Catering-Angebote einholen', status: 'in-progress', assignee: 'Tom', deadline: '2026-03-15', priority: 'high', description: '' },
        { id: generateItemId(), title: 'Speaker anfragen', status: 'in-progress', assignee: 'Lisa', deadline: '2026-03-20', priority: 'medium', description: '' },
        { id: generateItemId(), title: 'Technik-Rider erstellen', status: 'todo', assignee: '', deadline: '2026-04-01', priority: 'medium', description: '' },
        { id: generateItemId(), title: 'Drucksachen bestellen', status: 'todo', assignee: '', deadline: '2026-04-15', priority: 'low', description: '' }
    ];

    evt1.modules.checklists.lists = [
        {
            id: generateItemId(),
            name: 'Vor dem Event',
            items: [
                { text: 'Location-Vertrag unterschrieben', checked: true, checkedAt: '2026-02-10' },
                { text: 'Versicherung abgeschlossen', checked: true, checkedAt: '2026-02-15' },
                { text: 'Technik-Dienstleister beauftragt', checked: false, checkedAt: null },
                { text: 'Catering bestätigt', checked: false, checkedAt: null },
                { text: 'Einladungen versendet', checked: false, checkedAt: null },
                { text: 'Namensschilder gedruckt', checked: false, checkedAt: null }
            ]
        }
    ];

    const evt2 = createDefaultEvent('Innovation Summit Wien');
    Object.assign(evt2, {
        id: 'evt-demo-2',
        type: 'Messe',
        date: '2026-09-02',
        status: 'Entwurf',
        maxCapacity: 1200,
        activeModules: { gastro: true, sponsoring: true, noShow: true, aussteller: true, foerderung: true, merch: true },
        tickets: [{ id: generateItemId(), name: 'Messe-Pass', price: 190, amount: 800, sold: 0 }],
        noShowRate: 10,
        sponsors: [
            { id: generateItemId(), name: 'Naming Right Sponsor', value: 80000, confirmed: true },
            { id: generateItemId(), name: 'Diverse Partner', value: 40000, confirmed: false }
        ],
        gastroPerPax: 25,
        foerderungTotal: 20000,
        ausstellerTotal: 85000,
        merchPerPax: 12,
        locationCosts: 45000,
        techCosts: 60000,
        staff: [
            { id: generateItemId(), name: 'Messebau Team', cost: 20000 },
            { id: generateItemId(), name: 'Hostessen', cost: 15000 }
        ],
        marketing: [{ id: generateItemId(), name: 'Performance Marketing', cost: 25000 }],
        securityFix: 15000,
        miscFix: 10000,
        cateringVarPerPax: 30,
        materialVarPerPax: 20,
        otherVarPerPax: 5
    });

    return [evt1, evt2];
}

// ---- App State ----
const AppState = {
    userLevel: 0,  // 0 = nicht gesetzt (Onboarding), 1-3
    activeEventId: null,
    events: [],
    _listeners: {},

    // Observer
    on(eventName, fn) {
        if (!this._listeners[eventName]) this._listeners[eventName] = [];
        this._listeners[eventName].push(fn);
    },

    off(eventName, fn) {
        if (!this._listeners[eventName]) return;
        this._listeners[eventName] = this._listeners[eventName].filter(f => f !== fn);
    },

    emit(eventName, data) {
        if (!this._listeners[eventName]) return;
        this._listeners[eventName].forEach(fn => fn(data));
    },

    // Active Event
    getActiveEvent() {
        return this.events.find(e => e.id === this.activeEventId) || null;
    },

    setActiveEvent(id) {
        this.activeEventId = id;
        this.save();
        this.emit('activeEventChanged', this.getActiveEvent());
    },

    // CRUD
    addEvent(event) {
        this.events.push(event);
        this.save();
        this.emit('eventsChanged', this.events);
        return event;
    },

    updateEvent(id, updates) {
        const event = this.events.find(e => e.id === id);
        if (!event) return;
        Object.assign(event, updates, { lastModified: new Date().toISOString().split('T')[0] });
        this.save();
        this.emit('eventUpdated', event);
    },

    deleteEvent(id) {
        this.events = this.events.filter(e => e.id !== id);
        if (this.activeEventId === id) this.activeEventId = null;
        this.save();
        this.emit('eventsChanged', this.events);
    },

    // Level
    setLevel(level) {
        this.userLevel = level;
        this.save();
        this.emit('levelChanged', level);
    },

    // Persistence
    save() {
        try {
            const data = {
                userLevel: this.userLevel,
                activeEventId: this.activeEventId,
                events: this.events
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (e) {
            console.warn('State save fehlgeschlagen:', e);
        }
    },

    load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                // First launch – load demo data
                this.events = createDemoEvents();
                this.userLevel = 0; // triggers onboarding
                return;
            }
            const data = JSON.parse(raw);
            this.userLevel = data.userLevel || 0;
            this.activeEventId = data.activeEventId || null;
            this.events = data.events || [];

            // Ensure all events have modules (migration for older data)
            this.events.forEach(evt => {
                if (!evt.modules) {
                    evt.modules = createDefaultEvent().modules;
                }
                // Fill any missing module keys
                const defaults = createDefaultEvent().modules;
                for (const key of Object.keys(defaults)) {
                    if (!evt.modules[key]) {
                        evt.modules[key] = defaults[key];
                    }
                }
            });
        } catch (e) {
            console.warn('State load fehlgeschlagen:', e);
            this.events = createDemoEvents();
            this.userLevel = 0;
        }
    },

    reset() {
        localStorage.removeItem(STORAGE_KEY);
        this.events = createDemoEvents();
        this.userLevel = 0;
        this.activeEventId = null;
        this.emit('reset');
    }
};

export default AppState;
