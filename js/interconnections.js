/**
 * interconnections.js – Modul-Verknüpfungen
 * Berechnet automatische Querverbindungen zwischen Modulen.
 * Wird vom Dashboard und einzelnen Modulen aufgerufen.
 */

import { formatEur, sumArray } from './ui.js';

/**
 * Sammelt alle automatisch generierten Budget-Positionen aus anderen Modulen.
 * Diese werden im Budget-Modul als "verknüpfte Positionen" angezeigt.
 */
export function getLinkedBudgetItems(event) {
    const items = [];

    // Dienstleister mit Kosten (falls vorhanden)
    const contacts = event.modules?.dienstleister?.contacts || [];
    contacts.forEach(c => {
        if (c.cost && c.cost > 0) {
            items.push({
                source: 'dienstleister',
                sourceLabel: 'Dienstleister',
                description: `${c.name} (${c.category || 'Sonstig'})`,
                amount: c.cost,
                category: c.category || 'Sonstiges'
            });
        }
    });

    // Equipment Mietkosten
    const equipment = event.modules?.equipment?.items || [];
    equipment.forEach(eq => {
        if (eq.ownership === 'Miete' && eq.cost > 0) {
            items.push({
                source: 'equipment',
                sourceLabel: 'Equipment',
                description: `${eq.name} (Miete, ${eq.quantity}x)`,
                amount: eq.cost * (eq.quantity || 1),
                category: 'Technik'
            });
        }
    });

    // Crew-Kosten (falls Stundensatz vorhanden)
    const shifts = event.modules?.crew?.shifts || [];
    shifts.forEach(s => {
        if (s.cost && s.cost > 0) {
            items.push({
                source: 'crew',
                sourceLabel: 'Crew',
                description: `${s.person} – ${s.role}`,
                amount: s.cost,
                category: 'Personal'
            });
        }
    });

    // Vertragskosten
    const contracts = event.modules?.vertraege?.contracts || [];
    contracts.forEach(v => {
        if (v.amount > 0 && v.status === 'Aktiv') {
            items.push({
                source: 'vertraege',
                sourceLabel: 'Vertrag',
                description: `${v.partner} – ${v.subject}`,
                amount: v.amount,
                category: 'Sonstiges'
            });
        }
    });

    return items;
}

/**
 * Sammelt automatisch generierte Meilensteine/Deadlines aus anderen Modulen.
 */
export function getLinkedMilestones(event) {
    const items = [];

    // Genehmigungsfristen → Meilensteine
    const permits = event.modules?.genehmigungen?.items || [];
    permits.forEach(g => {
        if (g.deadline && g.status !== 'Genehmigt') {
            items.push({
                source: 'genehmigungen',
                sourceLabel: 'Genehmigung',
                title: `Genehmigung: ${g.name}`,
                date: g.deadline,
                type: 'Genehmigung',
                status: g.status === 'Abgelehnt' ? 'überfällig' : (new Date(g.deadline) < new Date() ? 'überfällig' : 'offen'),
                critical: true
            });
        }
    });

    // Vertragsfristen → Meilensteine
    const contracts = event.modules?.vertraege?.contracts || [];
    contracts.forEach(v => {
        if (v.endDate && v.status === 'Aktiv') {
            items.push({
                source: 'vertraege',
                sourceLabel: 'Vertrag',
                title: `Vertrag endet: ${v.partner}`,
                date: v.endDate,
                type: 'Deadline',
                status: new Date(v.endDate) < new Date() ? 'überfällig' : 'offen',
                critical: false
            });
        }
        if (v.noticePeriod && v.endDate && v.status === 'Aktiv') {
            // Compute notice date
            const endDate = new Date(v.endDate);
            const noticeDays = parseInt(v.noticePeriod) || 30;
            const noticeDate = new Date(endDate);
            noticeDate.setDate(noticeDate.getDate() - noticeDays);
            if (noticeDate > new Date()) {
                items.push({
                    source: 'vertraege',
                    sourceLabel: 'Vertrag',
                    title: `Kündigungsfrist: ${v.partner}`,
                    date: noticeDate.toISOString().split('T')[0],
                    type: 'Deadline',
                    status: 'offen',
                    critical: true
                });
            }
        }
    });

    return items;
}

/**
 * Sammelt Warnungen / "Hab ich was vergessen?"-Checks.
 * Wird vom Dashboard aufgerufen.
 */
export function getPlausibilityWarnings(event, level) {
    const warnings = [];
    const totalPax = sumArray(event.tickets, 'amount');

    // Budget/Pax Check
    const totalCosts = (event.locationCosts || 0) + (event.techCosts || 0) +
        sumArray(event.staff, 'cost') + sumArray(event.marketing, 'cost') +
        (event.securityFix || 0) + (event.miscFix || 0);
    if (totalPax > 0 && totalCosts > 0) {
        const costPerPax = totalCosts / totalPax;
        if (costPerPax < 5) {
            warnings.push({
                type: 'danger',
                text: `Fixkosten pro Teilnehmer extrem niedrig (${formatEur(costPerPax)}/Pax). Ist die Kalkulation vollständig?`
            });
        }
    }

    // Personal/Pax Check
    if (totalPax > 100) {
        const securityCount = (event.modules?.sicherheit?.securityAnzahl || 0);
        const recommendedSecurity = Math.ceil(totalPax / 100);
        if (level >= 3 && securityCount > 0 && securityCount < recommendedSecurity) {
            warnings.push({
                type: 'warning',
                text: `Security: ${securityCount} eingeplant, Empfehlung für ${totalPax} Pax: mindestens ${recommendedSecurity} (Faustregel 1:100)`
            });
        }
    }

    // Sanitäter Check
    if (totalPax > 500 && level >= 3) {
        const sanitaeter = event.modules?.sicherheit?.sanitaeterAnzahl || 0;
        const recommendedSanit = Math.ceil(totalPax / 500);
        if (sanitaeter < recommendedSanit) {
            warnings.push({
                type: 'warning',
                text: `Sanitätsversorgung: ${sanitaeter} eingeplant, Empfehlung für ${totalPax} Pax: mindestens ${recommendedSanit}`
            });
        }
    }

    // Keine Versicherung bei großem Event
    if (totalPax > 200 && (event.miscFix || 0) === 0) {
        warnings.push({
            type: 'info',
            text: 'Bei >200 Teilnehmern: Hast du an eine Veranstalterhaftpflichtversicherung gedacht?'
        });
    }

    // Catering ohne Gastro-Modul
    if (totalPax > 50 && !event.activeModules?.gastro && event.cateringVarPerPax === 0) {
        warnings.push({
            type: 'info',
            text: 'Gastronomie ist deaktiviert. Ist für deine Gäste keine Verpflegung geplant?'
        });
    }

    // Outdoor ohne Wetter-Risiko
    if ((event.type === 'Festival' || event.type === 'Konzert') && level >= 3) {
        const risks = event.modules?.risiko?.risks || [];
        const hasWeatherRisk = risks.some(r => r.name?.toLowerCase().includes('wetter') || r.name?.toLowerCase().includes('regen'));
        if (!hasWeatherRisk) {
            warnings.push({
                type: 'info',
                text: 'Outdoor-Event ohne Wetter-Risiko? Erwäge einen Eintrag in der Risikobewertung.'
            });
        }
    }

    return warnings;
}
