/// <reference types="cypress" />

describe('Counter sheet', () => {
    beforeEach(() => {
        cy.clearCookies();
        cy.clearLocalStorage();
        cy.visit('/home');
    });

    it('keeps actions reachable and discards canceled drafts', () => {
        for (const [width, height] of [
            [1000, 900],
            [440, 956],
            [320, 400],
        ]) {
            cy.viewport(width, height);
            cy.get('[data-testid="add-counter-button"]').click();
            cy.get('[data-testid="home-counter-form"]').should(($sheet) => {
                const bounds = $sheet[0].getBoundingClientRect();
                expect(bounds.bottom, 'sheet touches viewport bottom').to.be.closeTo(height, 1);
                expect(bounds.top, 'sheet stays inside viewport').to.be.at.least(0);
                expect(bounds.width, 'sheet fits viewport width').to.be.at.most(width);
            });
            cy.get('[data-testid="counter-title"]').should('have.value', '').type('Discard this draft');
            cy.get('[data-testid="counter-form-submit"]').should(($button) => {
                const bounds = $button[0].getBoundingClientRect();
                expect(bounds.top, 'save action remains on screen').to.be.at.least(0);
                expect(bounds.bottom, 'save action clears viewport bottom').to.be.at.most(height);
            });
            cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
            cy.get('[data-testid="home-counter-form"]').should('not.exist');
        }

        cy.viewport(440, 956);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').should('have.value', '');
        cy.focused().closest('[data-testid="home-counter-form"]').should('exist');
        cy.get('[data-testid="counter-title"]').focus().type('{esc}');
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid="add-counter-button"]').should('be.focused');
        cy.reload();
        cy.get('[data-testid="counter-list"]').should('not.exist');
    });

    it('saves a metric and decimal step, applies each tap, and discards canceled changes', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="counter-title-error"]').should('be.visible');
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-metric"]').type('16oz water bottle');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid$="-increment"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid="counter-increment-dialog"]').should(($dialog) => {
            const bounds = $dialog[0].getBoundingClientRect();
            expect((bounds.top + bounds.bottom) / 2, 'dialog centers in viewport').to.be.closeTo(422, 1);
        });
        cy.get('[data-testid="counter-increment-value"]').should('not.exist');
        cy.get('[data-testid="increment-editor-increase"]').click();
        cy.get('[data-testid="increment-editor-edit-value"]').should('have.text', '2');
        cy.get('[data-testid="increment-editor-decrease"]').click();
        cy.get('[data-testid="increment-editor-edit-value"]').should('have.text', '1').click();
        cy.get('[data-testid="counter-increment-value"]').clear().type('0');
        cy.get('[data-testid="counter-increment-save"]').click();
        cy.get('[data-testid="counter-increment-error"]').should('be.visible').and('have.css', 'text-align', 'center');
        cy.get('[data-testid="counter-increment-value"]').clear().type('0.1');
        cy.get('[data-testid="counter-increment-save"]').click();
        cy.get('[data-testid$="-count"]').should('have.text', '0');
        for (let tap = 0; tap < 3; tap += 1) cy.get('[data-testid$="-increase"]').click();
        cy.get('[data-testid$="-count"]').should('have.text', '0.3');
        cy.get('[data-testid$="-decrease"]').click();
        cy.get('[data-testid$="-count"]').should('have.text', '0.2');

        cy.get('[data-testid$="-increment"]').click();
        cy.get('[data-testid="increment-editor-edit-value"]').click();
        cy.get('[data-testid="counter-increment-value"]').clear().type('2.5');
        cy.get('[data-testid="counter-increment-cancel"]').click();
        cy.get('[data-testid$="-increment"]').should('be.focused');
        cy.reload();
        cy.get('[data-testid$="-metric"]').should('have.text', '16oz water bottle');
        cy.get('[data-testid$="-increment"]').should('have.text', '± 0.1');
        cy.get('[data-testid$="-count"]').should('have.text', '0.2');

        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-metric"]').clear();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.reload();
        cy.get('[data-testid$="-metric"]').should('not.exist');
        cy.get('[data-testid$="-increment"]').should('have.text', '± 0.1');
    });

    it('dismisses increment changes only when clicking outside the dialog', () => {
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');

        for (const [width, height] of [
            [1000, 900],
            [390, 844],
        ]) {
            cy.viewport(width, height);
            cy.get('[data-testid$="-increment"]').click();
            cy.get('[data-testid="counter-increment-cancel"]').should('be.focused');
            cy.get('[data-testid="counter-increment-dialog"]').click(8, 8);
            cy.get('[data-testid="increment-editor-edit-value"]').should('have.text', '1').click();
            cy.get('[data-testid="counter-increment-value"]').clear().type('2.5');
            cy.get('[data-testid="counter-increment-dialog-backdrop"]')
                .should(($backdrop) => {
                    const backdrop = $backdrop[0];
                    const { left, top } = backdrop.getBoundingClientRect();
                    expect(backdrop.ownerDocument.elementFromPoint(left + 10, top + 10)).to.equal(backdrop);
                })
                // Cypress checks the covered center; verify the actual outside hit target above instead.
                .click(10, 10, { force: true });
            cy.get('[data-testid="counter-increment-dialog"]').should('not.exist');
            cy.get('[data-testid$="-increment"]').should('be.focused');
        }

        cy.reload();
        cy.get('[data-testid$="-increment"]').should('have.text', '± 1');
    });

    it('edits the count with its decimal step and saves negative values and zero', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-form-submit"]').click();
        // The form puts the focus back on the add button when it closes. That must not occur while
        // the test types in the dialog.
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid$="-increment"]').click();
        cy.get('[data-testid="increment-editor-edit-value"]').click();
        cy.get('[data-testid="counter-increment-value"]').clear().type('0.5');
        cy.get('[data-testid="counter-increment-save"]').click();

        cy.get('[data-testid$="-count"]').click();
        cy.get('[data-testid="counter-count-value"]')
            .should('have.attr', 'inputmode', 'decimal')
            .and('have.value', '0')
            .clear()
            .type('12,5');
        cy.get('[data-testid="counter-count-toggle-sign"]').click();
        cy.get('[data-testid="counter-count-value"]').should('have.value', '-12,5');
        cy.get('[data-testid="counter-count-toggle-sign"]').click();
        cy.get('[data-testid="counter-count-value"]').should('have.value', '12,5');
        cy.get('[data-testid="counter-count-toggle-sign"]').click();
        cy.get('[data-testid="count-editor-increase"]').click();
        cy.get('[data-testid="count-editor-count"]').should('have.text', '-12').click();
        cy.get('[data-testid="counter-count-value"]').clear().type('-12.75');
        cy.get('[data-testid="counter-count-save"]').click();
        cy.get('[data-testid="counter-count-dialog"]').should('not.exist');
        cy.get('[data-testid$="-count"]').should('have.text', '-12.75');
        cy.get('[data-testid$="-increase"]').click();
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '-12.25').click();
        cy.get('[data-testid="counter-count-value"]').clear().type('0');
        cy.get('[data-testid="counter-count-save"]').click();
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '0');
    });

    it('keeps number form actions smaller than the steppers and above the title midpoint', () => {
        cy.viewport(320, 568);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-form-submit"]').click();

        for (const [width, height, titleSize] of [
            [320, 568, 24],
            [440, 956, 32],
        ]) {
            cy.viewport(width, height);
            for (const field of ['increment', 'count']) {
                cy.get(`[data-testid$="-${field}"]`).click();
                cy.get(`[data-testid="counter-${field}-dialog-title"]`).invoke('css', 'font-size', `${titleSize}px`);
                cy.get(`[data-testid="${field}-editor-increase"]`).then(($step) => {
                    const step = $step[0].getBoundingClientRect();
                    cy.get(`[data-testid="counter-${field}-dialog-title"]`).then(($title) => {
                        const title = $title[0].getBoundingClientRect();
                        for (const action of ['cancel', 'save']) {
                            cy.get(`[data-testid="counter-${field}-${action}"]`).should(($button) => {
                                const bounds = $button[0].getBoundingClientRect();
                                expect(bounds.width, `${action} width is slightly smaller`).to.equal(step.width - 4);
                                expect(bounds.height, `${action} height is slightly smaller`).to.equal(step.height - 4);
                                expect(bounds.bottom, `${action} bottom aligns with title midpoint`).to.be.closeTo(
                                    title.top + title.height / 2,
                                    1,
                                );
                                expect(bounds.left).to.be.at.least(20);
                                expect(bounds.right).to.be.at.most(width - 20);
                            });
                        }
                    });
                });
                cy.get(`[data-testid="counter-${field}-cancel"]`).click();
            }
        }
    });

    it('rejects invalid counts and discards drafts on cancel or outside press', () => {
        cy.viewport(320, 568);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid$="-count"]').click();
        cy.get('[data-testid="counter-count-value"]').should('be.focused');
        for (const draft of ['', '-', '1.0000001', '1000000000', 'NaN']) {
            cy.get('[data-testid="counter-count-value"]').clear().should('have.value', '');
            if (draft) cy.get('[data-testid="counter-count-value"]').type(draft);
            cy.get('[data-testid="counter-count-save"]').click();
            cy.get('[data-testid="counter-count-error"]').should('be.visible').and('have.css', 'text-align', 'center');
            cy.get('[data-testid="counter-count-value"]').should('have.value', draft);
        }
        cy.get('[data-testid="counter-count-value"]').clear().type('42');
        cy.get('[data-testid="counter-count-cancel"]').click();
        cy.get('[data-testid$="-count"]').should('have.text', '0').click();
        cy.get('[data-testid="counter-count-value"]').should('have.value', '0').clear().type('99');
        cy.get('[data-testid="counter-count-dialog-backdrop"]').click(10, 10, { force: true });
        cy.get('[data-testid="counter-count-dialog"]').should('not.exist');
        cy.get('[data-testid$="-edit-value"]').should('be.focused');
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '0');
    });

    it('saves a goal, marks it reached at the goal count, and removes it', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-goal"]').type('0');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="counter-goal-error"]').should('be.visible');
        cy.get('[data-testid="counter-goal"]').clear().type('1,5');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');

        cy.get('[data-testid$="-increase"]').click();
        cy.get('[data-testid$="-progress"]').should('exist');
        cy.get('[data-testid$="-goal-reached"]').should('not.exist');
        cy.get('[data-testid$="-increase"]').click();
        cy.reload();
        cy.get('[data-testid$="-goal-reached"]').should('exist');

        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-goal"]').should('have.value', '1.5').clear();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '2');
        cy.get('[data-testid$="-progress"]').should('not.exist');
    });

    it('resets a count when its period ends, and keeps the count when the reset is removed', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-reset-DAILY"]').check();
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid$="-increase"]').click().click();
        cy.get('[data-testid$="-progress"]').should('exist');

        // Move the saved period back one day. This has the same effect as midnight.
        cy.window().then((win) => {
            const state = JSON.parse(win.localStorage.getItem('app_counters')!);
            const start = Date.parse(state.counters[0].periodStart);
            state.counters[0].periodStart = new Date(start - 86_400_000).toISOString();
            win.localStorage.setItem('app_counters', JSON.stringify(state));
        });
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '0');
        cy.get('[data-testid$="-increase"]').click();

        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-reset-DAILY"]').should('be.checked');
        cy.get('[data-testid="counter-reset-NEVER"]').check();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.reload();
        cy.get('[data-testid$="-count"]').should('have.text', '1');
        cy.get('[data-testid$="-progress"]').should('not.exist');
    });

    it('sets the count from zero when the period ends while the count dialog is open', () => {
        const count = '[data-testid^="counter-"][data-testid$="-count"]';
        cy.viewport(390, 844);
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-reset-DAILY"]').check();
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.get('[data-testid$="-increase"]').click().click();
        cy.get(count).should('have.text', '2').click();

        // The next day starts, and the app becomes active again.
        cy.clock(Date.now() + 86_400_000, ['Date']);
        cy.document().then((page) => page.dispatchEvent(new Event('visibilitychange')));
        cy.get(count).should('have.text', '0');
        cy.get('[data-testid="counter-count-value"]').clear().type('3');
        cy.get('[data-testid="counter-count-save"]').click();

        cy.get(count).should('have.text', '3');
    });

    it('starts a weekly period on the chosen day', () => {
        // getDay gives 3 for Wednesday and 5 for Friday.
        const periodStartsOn = (day: number) =>
            cy.window().should((win) => {
                const [counter] = JSON.parse(win.localStorage.getItem('app_counters')!).counters;
                expect(new Date(counter.periodStart).getDay()).to.equal(day);
            });
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-reset-WEEKLY"]').check();
        cy.get('[data-testid="counter-reset-day-4"]').check();
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        periodStartsOn(3);

        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-reset-day-6"]').check();
        periodStartsOn(5);
    });

    it('starts a period at the chosen time and on the chosen day of the month', () => {
        // Day 31 is the last day of a shorter month.
        const periodStartsAt = (hours: number, minutes: number) =>
            cy.window().should((win) => {
                const [counter] = JSON.parse(win.localStorage.getItem('app_counters')!).counters;
                const start = new Date(counter.periodStart);
                const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
                expect([start.getDate(), start.getHours(), start.getMinutes()]).to.deep.equal([
                    lastDay,
                    hours,
                    minutes,
                ]);
            });
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Rent');
        cy.get('[data-testid="counter-reset-MONTHLY"]').check();
        cy.get('[data-testid="counter-reset-month-day"]').select('31');
        cy.get('[data-testid="counter-reset-time"]').type('04:30');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        periodStartsAt(4, 30);

        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-reset-time"]').type('06:15');
        periodStartsAt(6, 15);
    });

    it('keeps Reset off on a shared counter while a member has an older app', () => {
        const user = {
            id: 'owner-user',
            username: 'owner',
            email: 'owner@example.com',
            tier: 'PREMIUM',
            emailVerified: true,
        };
        const counter = {
            id: crypto.randomUUID(),
            userId: user.id,
            title: 'Team water',
            count: 0,
            type: 'SHARED',
            inviteCode: 'invite',
            color: '#000000',
        };
        const member = { id: 'member-user', username: 'Sam', isOwner: false, needsUpdate: true, lastAction: null };
        cy.intercept('GET', '**/users/check-auth', { body: { success: true, data: { user } } });
        cy.intercept('GET', '**/counters', { body: { success: true, data: { counters: [counter] } } });
        cy.intercept('GET', `**/counters/${counter.id}/members`, { body: { success: true, data: [member] } });
        cy.visit('/home', {
            onBeforeLoad(win) {
                win.localStorage.setItem('auth_user_profile', JSON.stringify(user));
            },
        });
        cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
        cy.get(`[data-testid="counter-${counter.id}-edit"]`).click();
        cy.get('[data-testid="counter-reset-error"]').should('be.visible');
        cy.get('[data-testid="counter-reset-DAILY"]').should('be.disabled');
    });

    it('returns Reset to Never when the server refuses the rule, and still syncs the taps of the counter', () => {
        const user = {
            id: 'owner-user',
            username: 'owner',
            email: 'owner@example.com',
            tier: 'PREMIUM',
            emailVerified: true,
        };
        const counter = {
            id: crypto.randomUUID(),
            userId: user.id,
            title: 'Team water',
            count: 0,
            increment: 1,
            type: 'SHARED',
            inviteCode: 'invite',
            color: '#000000',
        };
        const member = { id: 'member-user', username: 'Sam', isOwner: false, lastAction: null };
        // The member signs in on a device with an older app after the sheet opens.
        let refused = false;
        cy.intercept('GET', '**/users/check-auth', { body: { success: true, data: { user } } });
        cy.intercept('GET', '**/counters', { body: { success: true, data: { counters: [counter] } } });
        cy.intercept('GET', `**/counters/${counter.id}/members`, (req) =>
            req.reply({ success: true, data: [{ ...member, needsUpdate: refused }] }),
        );
        cy.intercept('PUT', `**/counters/update/${counter.id}`, (req) => {
            refused = true;
            req.reply(409, { success: false, code: 'RESET_BLOCKED', message: 'Sam needs to update Tally' });
        });
        cy.intercept('PUT', `**/counters/increment/${counter.id}`, {
            body: { success: true, data: { counter: { ...counter, count: 1 } } },
        }).as('tap');
        cy.visit('/home', {
            onBeforeLoad(win) {
                win.localStorage.setItem('auth_user_profile', JSON.stringify(user));
            },
        });
        cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
        cy.get(`[data-testid="counter-${counter.id}-edit"]`).click();
        cy.get('[data-testid="counter-reset-DAILY"]').check();
        cy.get('[data-testid="counter-reset-NEVER"]').should('be.checked');
        cy.get('[data-testid="counter-reset-error"]').should('be.visible');
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get(`[data-testid="counter-${counter.id}-increase"]`).click();
        cy.wait('@tap');
    });

    it('saves a new name when the field loses focus, and restores the first name when the sheet closes empty', () => {
        const savedTitle = (title: string) =>
            cy.window().should((win) => {
                expect(JSON.parse(win.localStorage.getItem('app_counters')!).counters[0].title).to.equal(title);
            });
        cy.get('[data-testid="add-counter-button"]').click();
        cy.get('[data-testid="counter-title"]').type('Water');
        cy.get('[data-testid="counter-form-submit"]').click();
        cy.get('[data-testid$="-menu"]').click();
        cy.get('[data-testid$="-edit"]').click();
        cy.get('[data-testid="counter-title"]').clear().type('Juice').blur();
        savedTitle('Juice');
        cy.get('[data-testid="counter-title"]').clear();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        savedTitle('Water');
    });

    it('preserves a saved color when editing a counter', () => {
        const counter = {
            id: crypto.randomUUID(),
            title: 'Water',
            color: '#2563eb',
            metric: null,
            count: 0,
            increment: 1,
            userId: 'guest',
            type: 'PERSONAL',
            inviteCode: null,
        };
        cy.visit('/home', {
            onBeforeLoad(win) {
                win.localStorage.setItem('app_counters', JSON.stringify({ counters: [counter], widgetReceipts: [] }));
            },
        });
        cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
        cy.get(`[data-testid="counter-${counter.id}-edit"]`).click();
        cy.get('[data-testid="counter-title"]').clear().type('Water bottles');
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="home-counter-form"]').should('not.exist');
        cy.reload();
        cy.window().should((win) => {
            const { counters } = JSON.parse(win.localStorage.getItem('app_counters')!);
            expect(counters[0]).to.include({ id: counter.id, title: 'Water bottles', color: '#2563eb' });
        });
    });
});
