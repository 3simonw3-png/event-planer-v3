/**
 * economics.js – Kalkulationsengine (portiert aus V2 data.js)
 * Event-Planer V3
 */

import { sumArray, formatEur } from './ui.js';

/**
 * Berechnet alle wirtschaftlichen Kennzahlen eines Events.
 * Erlaubt Simulation-Overrides für Live-Berechnungen.
 */
export function calculateEconomics(event, overrides = null) {
    if (!event) return null;

    // 1. Array-Summierungen (Base State)
    const totalTicketAmount = sumArray(event.tickets, 'amount');
    const totalTicketSold = sumArray(event.tickets, 'sold');

    // Durchschnittlicher Ticketpreis aus dem Mix
    let totalExpectedTicketRevenue = 0;
    (event.tickets || []).forEach(t => { totalExpectedTicketRevenue += t.amount * t.price; });
    const avgTicketPriceState = totalTicketAmount > 0 ? (totalExpectedTicketRevenue / totalTicketAmount) : 0;

    // Sponsoring
    const totalSponsoringState = sumArray(event.sponsors, 'value');
    const confirmedSponsoringState = (event.sponsors || [])
        .filter(s => s.confirmed)
        .reduce((acc, curr) => acc + (curr.value || 0), 0);

    // Personal & Marketing
    const totalStaff = sumArray(event.staff, 'cost');
    const totalMarketing = sumArray(event.marketing, 'cost');

    // 2. Apply Overrides (Simulation)
    const simAttendees = overrides?.attendees ?? totalTicketAmount;
    const avgTicketPrice = overrides?.ticketPrice ?? avgTicketPriceState;
    const simSponsoring = overrides?.sponsoringTotal ?? totalSponsoringState;
    const simLocation = overrides?.locationCosts ?? event.locationCosts;
    const simTech = overrides?.techCosts ?? event.techCosts;

    // Tatsächliche Teilnehmer nach No-Show
    let actualAttendees = simAttendees;
    if (event.activeModules?.noShow && event.noShowRate > 0) {
        actualAttendees = Math.floor(simAttendees * (1 - (event.noShowRate / 100)));
    }

    // --- KOSTEN ---
    const fixkosten = simLocation + simTech + totalStaff + totalMarketing +
                      (event.securityFix || 0) + (event.miscFix || 0);

    let cateringCostPerPax = event.activeModules?.gastro ? (event.cateringVarPerPax || 0) : 0;
    let varCateringTotal = actualAttendees * cateringCostPerPax;
    let varMaterialTotal = simAttendees * ((event.materialVarPerPax || 0) + (event.otherVarPerPax || 0));

    const varKostenTotal = varCateringTotal + varMaterialTotal;
    const varCostPerTicketSold = simAttendees > 0 ? (varKostenTotal / simAttendees) : 0;
    const totalKosten = fixkosten + varKostenTotal;

    // --- ERLÖSE ---
    const ticketRevenue = simAttendees * avgTicketPrice;

    const actualGastroPax = event.activeModules?.gastro ? actualAttendees : 0;
    const gastroRevenue = actualGastroPax * (event.gastroPerPax || 0);
    const merchRevenue = event.activeModules?.merch ? (actualAttendees * (event.merchPerPax || 0)) : 0;

    const sponsoringRevenue = event.activeModules?.sponsoring ? simSponsoring : 0;
    const foerderungRevenue = event.activeModules?.foerderung ? (event.foerderungTotal || 0) : 0;
    const ausstellerRevenue = event.activeModules?.aussteller ? (event.ausstellerTotal || 0) : 0;
    const fixedRevenues = sponsoringRevenue + foerderungRevenue + ausstellerRevenue;

    const totalErloese = ticketRevenue + gastroRevenue + merchRevenue + fixedRevenues;

    // --- KPIs ---
    const ergebnis = totalErloese - totalKosten;
    const isProfitable = ergebnis >= 0;

    const deckungsbeitragTotal = totalErloese - varKostenTotal;
    const deckungsbeitragPerPax = simAttendees > 0
        ? (deckungsbeitragTotal - fixedRevenues) / simAttendees
        : 0;

    // Break-Even Point
    const netFixToCover = Math.max(0, fixkosten - fixedRevenues);
    let bePax = 0;
    if (deckungsbeitragPerPax > 0) {
        bePax = Math.ceil(netFixToCover / deckungsbeitragPerPax);
    } else if (netFixToCover === 0) {
        bePax = 0;
    } else {
        bePax = 9999;
    }

    let beTicketPrice = 0;
    if (simAttendees > 0) {
        const expectedOtherRev = gastroRevenue + merchRevenue;
        const requiredTicketRev = totalKosten - fixedRevenues - expectedOtherRev;
        beTicketPrice = Math.max(0, Math.ceil(requiredTicketRev / simAttendees));
    }

    const sicherheitsabstand = simAttendees - bePax;

    return {
        // Base sums
        baseTotalTickets: totalTicketAmount,
        baseSoldTickets: totalTicketSold,
        baseAvgTicketPrice: avgTicketPriceState,
        baseSponsoringTotal: totalSponsoringState,
        baseSponsoringConfirmed: confirmedSponsoringState,
        baseStaffTotal: totalStaff,
        baseMarketingTotal: totalMarketing,

        // Sim
        simAttendees,
        actualAttendees,

        // Kosten
        fixkosten,
        varKostenTotal,
        totalKosten,
        varCostPerTicketSold,

        // Erlöse
        ticketRevenue,
        gastroRevenue,
        merchRevenue,
        sponsoringRevenue,
        foerderungRevenue,
        ausstellerRevenue,
        fixedRevenues,
        totalErloese,

        // KPIs
        ergebnis,
        isProfitable,
        deckungsbeitragTotal,
        deckungsbeitragPerPax,
        bePax,
        beTicketPrice,
        sicherheitsabstand,

        // Breakdowns
        costBreakdown: {
            'Location': simLocation,
            'Technik': simTech,
            'Personal': totalStaff,
            'Catering (Var)': varCateringTotal,
            'Material (Var)': varMaterialTotal,
            'Marketing': totalMarketing,
            'Sicherheit & Sonstig.': (event.securityFix || 0) + (event.miscFix || 0)
        },
        revenueBreakdown: Object.fromEntries(
            Object.entries({
                'Tickets': ticketRevenue,
                'Sponsoring': sponsoringRevenue,
                'Gastronomie': gastroRevenue,
                'Aussteller': ausstellerRevenue,
                'Förderungen': foerderungRevenue,
                'Merch': merchRevenue
            }).filter(([_, v]) => v > 0)
        )
    };
}

/**
 * Health-Score berechnen (A/B/C/D)
 */
export function getHealthScore(computed, event) {
    if (!computed) return { score: '-', text: '', colorClass: 'text-muted', risk: 'N/A', riskClass: 'badge-secondary' };

    const { ergebnis, sicherheitsabstand, bePax, totalErloese } = computed;

    if (totalErloese === 0 && event?.type === 'Internes Event') {
        return {
            score: '-',
            text: 'Internes Kostenstellen-Event. Kein Gewinnziel.',
            colorClass: 'text-muted',
            risk: 'N/A',
            riskClass: 'badge-secondary'
        };
    }

    const marginPct = totalErloese > 0 ? (ergebnis / totalErloese) * 100 : 0;
    const safetyRatio = bePax > 0 ? (sicherheitsabstand / bePax) : 0;

    if (marginPct > 15 && safetyRatio > 0.2) {
        return { score: 'A', text: 'Robuste wirtschaftliche Lage. Solider Puffer vorhanden.', colorClass: 'text-green', risk: 'Gering', riskClass: 'badge-success' };
    } else if (marginPct > 5 && safetyRatio > 0.05) {
        return { score: 'B', text: 'Wirtschaftlich stabil, aber anfällig für Schwankungen.', colorClass: 'text-orange', risk: 'Mittel', riskClass: 'badge-warning' };
    } else if (ergebnis >= 0) {
        return { score: 'C', text: 'Knapp profitabel. Keine Reserven für unerwartete Kosten.', colorClass: 'text-orange', risk: 'Erhöht', riskClass: 'badge-warning' };
    } else {
        return { score: 'D', text: 'Zuschussgeschäft. Deutlicher Verlust erwartet.', colorClass: 'text-red', risk: 'Kritisch', riskClass: 'badge-danger' };
    }
}
