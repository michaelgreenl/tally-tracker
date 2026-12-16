/// <reference types="cypress" />

describe('Counter history', () => {
    const user = {
        id: 'history-user',
        username: 'history_user',
        email: 'history@example.com',
        tier: 'BASIC',
        emailVerified: true,
    };
    const counter = {
        id: crypto.randomUUID(),
        userId: user.id,
        title: 'Water',
        count: 2,
        goal: 2,
        increment: 1,
        type: 'PERSONAL',
        inviteCode: null,
        color: '#000000',
    };
    const other = { ...counter, id: crypto.randomUUID(), title: 'Steps', goal: null };
    // The clock of the page stops at 15:00 on 18 November 2026, in the time zone of the browser.
    const time = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).toISOString();
    const changes = [
        { id: '1', amount: 1, at: time(17, 9) },
        { id: '2', amount: 1, at: time(18, 9) },
    ];

    beforeEach(() => {
        cy.clearCookies();
        cy.clearLocalStorage();
        cy.clock(new Date(2026, 10, 18, 15), ['Date']);
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: { success: true, data: { changes, countBefore: 0 } },
        });
        cy.intercept('GET', `**/counters/${other.id}/changes*`, {
            body: { success: true, data: { changes: [], countBefore: 0 } },
        }).as('otherChanges');
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { body: { success: true, data: { counter } } }).as(
            'edit',
        );
        open();
    });

    // Opens the History of the counter. A test opens it again for a different account or counter.
    function open(account: object = user, shown: object = counter) {
        cy.intercept('GET', '**/users/check-auth', { body: { success: true, data: { user: account } } });
        cy.intercept('GET', '**/counters', { body: { success: true, data: { counters: [shown, other] } } });
        cy.visit('/home', {
            onBeforeLoad(win) {
                win.localStorage.setItem('auth_user_profile', JSON.stringify(account));
            },
        });
        cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
        cy.get(`[data-testid="counter-${counter.id}-history"]`).click();
    }

    const premium = { ...user, tier: 'PREMIUM' };
    const startedInSeptember = { ...counter, createdAt: new Date(2026, 8, 20).toISOString() };
    // The list is upside down in the page, so its end is the earliest month. It makes a few
    // months for each scroll.
    const scrollToEarliest = ($list: JQuery) => {
        $list[0].scrollTop = $list[0].scrollHeight;
    };

    it('shows the part of the goal of a day below its goal, and a check mark on a day that reached it', () => {
        cy.get('[data-testid="history-day-2026-11-17-summary"]').should('have.text', '50%');
        cy.get('[data-testid="history-day-2026-11-18-reached"]').should('exist');
    });

    it('adds earlier months when the user scrolls to the earliest month', () => {
        open(premium);
        // The list starts with 12 months. November 2025 is the month before the earliest of them.
        cy.get('[data-testid="history-months"]', { timeout: 15000 }).should(($list) => {
            scrollToEarliest($list);
            expect($list.find('[data-testid="history-month-2025-11"]')).to.have.length(1);
        });
    });

    it('ends the list at the month in which the counter started', () => {
        open(premium, startedInSeptember);
        cy.get('[data-testid="history-months"]', { timeout: 15000 }).should(($list) => {
            scrollToEarliest($list);
            expect($list.find('[data-testid="history-month-2026-09"]')).to.have.length(1);
        });
        // A list with no end makes the month before in this time.
        cy.wait(500);
        cy.get('[data-testid="history-months"]').then(scrollToEarliest);
        cy.get('[data-testid="history-month-2026-08"]').should('not.exist');
    });

    it('shows two months to a Basic account, and opens the Upgrade page for the months before', () => {
        open(user, startedInSeptember);
        cy.get('[data-testid="history-months"]', { timeout: 15000 }).should(($list) => {
            scrollToEarliest($list);
            expect($list.find('[data-testid="history-premium"]')).to.have.length(1);
        });
        cy.get('[data-testid="history-month-2026-09"]').should('not.exist');
        cy.get('[data-testid="history-premium"]').click();
        cy.location('pathname').should('eq', '/upgrade');
    });

    it('shows who made each action of a shared counter, and lets a member change only their own action', () => {
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: {
                success: true,
                data: {
                    changes: [
                        { id: '1', amount: 1, at: time(18, 9), userId: 'owner-user' },
                        { id: '2', amount: 1, at: time(18, 10), userId: user.id },
                    ],
                    usernames: { 'owner-user': 'ana', [user.id]: user.username },
                    countBefore: 0,
                },
            },
        });
        open(user, { ...counter, type: 'SHARED', userId: 'owner-user' });
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-action-0-name"]').should('exist');
        cy.get('[data-testid="history-action-0-time"]').should('have.attr', 'aria-disabled', 'true');
        cy.get('[data-testid="history-action-1-time"]').click();
        cy.get('[data-testid="history-time-editor"]').should('exist');
    });

    it('changes the counter on the same page', () => {
        cy.get('[data-testid="history-counter-menu"]').click();
        cy.get(`[data-testid="history-counter-${other.id}"]`).click();
        cy.wait('@otherChanges');

        cy.get('[data-testid="history-back"]').click();
        cy.location('pathname').should('eq', '/home');
    });

    // The remove button is behind its action. The focus moves the action away from it, as a swipe does.
    const removeFirstAction = () => cy.get('[data-testid="history-action-0-remove"]').focus().click();

    it('discards a canceled edit, and saves the edits of a day in one request when the sheet closes', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="history-edit-cancel"]').click();
        cy.get('[data-testid="history-action-0"]').should('exist');

        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="history-add"]').click();
        cy.get('[data-testid="history-time-save"]').click();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });

        cy.wait('@edit')
            .its('request.body')
            .should('deep.equal', { remove: ['2'], move: [], add: [{ amount: 1, at: time(18, 15) }] });
        cy.get('@edit.all').should('have.length', 1);
    });

    it('opens the sheet again with its draft when the save of a closed sheet fails', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { statusCode: 503, body: { success: false } }).as(
            'refused',
        );
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.wait('@refused');

        cy.get('[data-testid="history-edit-done"]').should('exist');
        cy.get('[data-testid="history-action-0"]').should('not.exist');
    });

    it('clears the message of a failed save when the next save works', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { statusCode: 503, body: { success: false } }).as(
            'refused',
        );
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@refused');
        cy.get('[data-testid="snackbar"]').should('exist');

        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { body: { success: true, data: { counter } } }).as(
            'saved',
        );
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@saved');
        cy.get('[data-testid="snackbar"]').should('not.exist');
    });

    it('keeps the page during a save, and opens the draft again when the save fails', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, {
            statusCode: 503,
            body: { success: false },
            delay: 500,
        }).as('refused');
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="history-back"]').click();
        cy.wait('@refused');

        cy.get('[data-testid="history-edit-done"]').should('exist');
    });

    it('goes back when a save that the Back button waited for works', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, {
            body: { success: true, data: { counter } },
            delay: 500,
        }).as('delayed');
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="history-back"]').click();
        cy.wait('@delayed');

        cy.location('pathname').should('eq', '/home');
    });

    it('sends the same save again after a save fails, so the server does not add its actions twice', () => {
        let attempts = 0;
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, (request) => {
            attempts += 1;
            request.reply(
                attempts === 1
                    ? { statusCode: 503, body: { success: false } }
                    : { body: { success: true, data: { counter } } },
            );
        }).as('save');
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        cy.get('[data-testid="history-add"]').click();
        cy.get('[data-testid="history-time-save"]').click();
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@save').then(({ request: first }) => {
            // A tap on Add changes nothing: the draft of a failed save stays as it is.
            cy.get('[data-testid="history-add"]').click({ force: true });
            cy.get('[data-testid="history-edit-done"]').click();
            cy.wait('@save').its('request.headers.x-idempotency-key').should('eq', first.headers['x-idempotency-key']);
        });
    });

    it('loads the changes again after a save fails, as the server can have that save', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { statusCode: 503, body: { success: false } }).as(
            'refused',
        );
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: { success: true, data: { changes, countBefore: 0 } },
        }).as('reload');
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@refused');

        cy.wait('@reload');
    });

    it('stays on a page that opened during a save that the Back button waited for', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, {
            body: { success: true, data: { counter } },
            delay: 2000,
        }).as('delayed');
        open(user, startedInSeptember);
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="history-back"]').click();
        cy.get('[data-testid="history-months"]').should(($list) => {
            scrollToEarliest($list);
            expect($list.find('[data-testid="history-premium"]')).to.have.length(1);
        });
        cy.get('[data-testid="history-premium"]').click();
        // The months load again after the save, and the Back of the save comes before that.
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: { success: true, data: { changes, countBefore: 0 } },
        }).as('reload');
        cy.wait('@delayed');
        cy.wait('@reload');

        cy.location('pathname').should('eq', '/upgrade');
    });

    it('starts no edit after a failed save until the day loads again', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { statusCode: 503, body: { success: false } }).as(
            'refused',
        );
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, { statusCode: 503, body: { success: false } }).as(
            'notLoaded',
        );
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@refused');
        cy.wait('@notLoaded');
        cy.get('[data-testid="history-edit-cancel"]').click();
        cy.get('[data-testid="history-edit"]').should('be.disabled');

        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: { success: true, data: { changes, countBefore: 0 } },
        }).as('loaded');
        cy.get('[data-testid="history-day-retry"]').click();
        cy.wait('@loaded');
        cy.get('[data-testid="history-edit"]').should('not.be.disabled');
    });

    it('starts no edit after a failed save when History opens again before the day loads', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, { statusCode: 503, body: { success: false } }).as(
            'refused',
        );
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, { statusCode: 503, body: { success: false } }).as(
            'notLoaded',
        );
        cy.get('[data-testid="history-edit-done"]').click();
        cy.wait('@refused');
        cy.get('[data-testid="history-edit-cancel"]').click();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="history-back"]').click();
        cy.get(`[data-testid="counter-${counter.id}-menu"]`).click();
        cy.get(`[data-testid="counter-${counter.id}-history"]`).click();
        cy.get('[data-testid="history-day-2026-11-18"]').click();

        cy.get('[data-testid="history-edit"]').should('be.disabled');
    });

    it('opens the draft of a failed save only when History is on top again', () => {
        cy.intercept('PUT', `**/counters/${counter.id}/changes`, {
            statusCode: 503,
            body: { success: false },
            delay: 2000,
        }).as('refused');
        open(user, startedInSeptember);
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        removeFirstAction();
        cy.get('[data-testid="counter-form-backdrop"]').click(5, 5, { force: true });
        cy.get('[data-testid="history-months"]').should(($list) => {
            scrollToEarliest($list);
            expect($list.find('[data-testid="history-premium"]')).to.have.length(1);
        });
        cy.get('[data-testid="history-premium"]').click();
        cy.wait('@refused');
        // The sheet opens 500 ms after it closed, when History is on top.
        cy.wait(800);
        cy.get('[data-testid="history-edit-done"]').should('not.exist');

        cy.go('back');
        cy.get('[data-testid="history-edit-done"]').should('exist');
    });

    it('adds an action to the day of the sheet after that day ended', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        // The sheet stays open until 01:00 of the next day.
        cy.tick(10 * 3_600_000);
        cy.get('[data-testid="history-add"]').click();
        cy.get('[data-testid="history-time-save"]').click();
        cy.get('[data-testid="history-edit-done"]').click();

        cy.wait('@edit')
            .its('request.body.add')
            .should('deep.equal', [{ amount: 1, at: time(18, 12) }]);
    });

    it('adds an action with the amount from its form, and adds nothing when the form closes', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        cy.get('[data-testid="history-add"]').click();
        cy.get('[data-testid="history-time-cancel"]').click();
        cy.get('[data-testid="history-action-1"]').should('not.exist');

        cy.get('[data-testid="history-add"]').click();
        cy.get('[data-testid="history-amount-increase"]').click();
        cy.get('[data-testid="history-time-save"]').click();
        cy.get('[data-testid="history-edit-done"]').click();

        cy.wait('@edit')
            .its('request.body.add')
            .should('deep.equal', [{ amount: 2, at: time(18, 15) }]);
    });

    it('lets the user remove a manual reset, but not a reset of the rule', () => {
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: {
                success: true,
                data: {
                    changes: [
                        { id: '2', amount: -3, at: time(18, 0), reset: 'SCHEDULED' },
                        { id: '3', amount: 1, at: time(18, 9) },
                        { id: '4', amount: -1, at: time(18, 10), reset: 'MANUAL' },
                    ],
                    countBefore: 0,
                },
            },
        });
        open();
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-action-0-remove"]').should('have.attr', 'aria-disabled', 'true');
        cy.get('[data-testid="history-action-2-remove"]').focus().click();

        cy.wait('@edit')
            .its('request.body')
            .should('deep.equal', { remove: ['4'], move: [], add: [] });
    });

    it('changes the time of an action in an edit, and saves it with the check mark', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').click();
        cy.get('[data-testid="history-action-0-time"]').click();
        cy.get('[data-testid="history-time"]').type('08:15');
        cy.get('[data-testid="history-time-save"]').click();
        cy.get('[data-testid="history-edit-done"]').click();

        cy.wait('@edit')
            .its('request.body.move')
            .should('deep.equal', [{ ids: ['2'], at: time(18, 8, 15) }]);
    });

    it('keeps a removal on the sheet when the changes do not load again after the save', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, { statusCode: 503, body: { success: false } });
        removeFirstAction();
        cy.wait('@edit');

        // The page has the answer of the failed request when its icon shows the error.
        cy.get('[data-testid="home-sync-error-icon"]').should('exist');
        cy.get('[data-testid="history-action-0"]').should('not.exist');
    });

    it('loads a day again from the sheet after its request failed', () => {
        const failed = { statusCode: 503, body: { success: false } };
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, failed);
        // A new page has no changes from an earlier request.
        cy.reload();
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-edit"]').should('not.exist');
        cy.intercept('GET', `**/counters/${counter.id}/changes*`, {
            body: { success: true, data: { changes, countBefore: 0 } },
        });
        cy.get('[data-testid="history-day-retry"]').click();

        cy.get('[data-testid="history-action-0"]').should('exist');
    });

    it('changes the amount of an action, and saves it at once without an edit', () => {
        cy.get('[data-testid="history-day-2026-11-18"]').click();
        cy.get('[data-testid="history-action-0-time"]').click();
        cy.get('[data-testid="history-amount-increase"]').click();
        cy.get('[data-testid="history-time-save"]').click();

        // The server cannot change an amount, so a new change replaces the old change.
        cy.wait('@edit')
            .its('request.body')
            .should('deep.equal', { remove: ['2'], move: [], add: [{ amount: 2, at: time(18, 9) }] });
    });
});
