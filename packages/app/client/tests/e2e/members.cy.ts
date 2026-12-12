/// <reference types="cypress" />

import type { ClientUser } from '@tally/core/client' with { 'resolution-mode': 'import' };

function signIn(username: string): Cypress.Chainable<ClientUser> {
    const credentials = { email: `members-${crypto.randomUUID()}@example.com`, password: 'Member-password1', username };
    cy.request('POST', '/users', credentials);
    cy.request('POST', '/users/username', { username });
    return cy.request('POST', '/users/login', credentials).then(({ body }) => {
        return cy.wrap(body.data.user as ClientUser, { log: false });
    });
}

function openHome(user: ClientUser) {
    cy.visit('/home', { onBeforeLoad: (win) => win.localStorage.setItem('auth_user_profile', JSON.stringify(user)) });
    // New accounts are not verified, so Home asks for verification at each launch.
    cy.get('[data-testid="verify-email-modal-skip"]').click();
}

function swipeLeft(memberId: string, distance = 0.4) {
    cy.get(`[data-testid="counter-member-${memberId}"]`).then(($row) => {
        const bounds = $row[0].getBoundingClientRect();
        const pointer = {
            eventConstructor: 'PointerEvent',
            pointerId: 1,
            pointerType: 'touch',
            button: 0,
            buttons: 1,
            clientY: bounds.top + bounds.height / 2,
        };
        cy.wrap($row).trigger('pointerdown', { ...pointer, clientX: bounds.right - 24 });
        for (let step = 1; step <= 12; step++) {
            cy.wrap($row).trigger('pointermove', {
                ...pointer,
                clientX: bounds.right - 24 - (bounds.width * distance * step) / 12,
                force: true,
            });
            cy.window().then(
                (win) => new Cypress.Promise<void>((resolve) => win.requestAnimationFrame(() => resolve())),
            );
        }
        cy.wrap($row).trigger('pointerup', {
            ...pointer,
            buttons: 0,
            clientX: bounds.right - 24 - bounds.width * distance,
            force: true,
        });
    });
}

describe('Usernames and counter members', () => {
    beforeEach(() => {
        cy.clearCookies();
        cy.clearLocalStorage();
        cy.viewport(375, 812);
    });
    afterEach(() => {
        cy.request('DELETE', '/users');
    });

    it('opens the member popup with timestamps fixed until reopened', () => {
        const counterId = crypto.randomUUID();
        const memberId = crypto.randomUUID();
        const title = 'A shared reading counter with a long name';
        let online = true;
        let amount = 1;
        const now = Date.now();
        cy.clock(now, ['Date', 'setInterval', 'clearInterval']);
        signIn(`reader_${crypto.randomUUID().replaceAll('-', '')}`).then((user: ClientUser) => {
            cy.intercept('GET', '**/counters', {
                body: {
                    success: true,
                    data: {
                        counters: [
                            {
                                id: counterId,
                                title,
                                count: 10,
                                increment: 1,
                                metric: 'pages',
                                type: 'SHARED',
                                userId: user.id,
                                inviteCode: crypto.randomUUID(),
                                color: null,
                                shares: [{ userId: memberId, status: 'ACCEPTED' }],
                            },
                        ],
                    },
                },
            });
            cy.intercept('GET', '**/counters/presence', (req) =>
                req.reply({ success: true, data: online ? [user.id, memberId] : [user.id] }),
            );
            cy.intercept('GET', `**/counters/${counterId}/members`, (req) =>
                req.reply({
                    success: true,
                    data: [
                        { id: user.id, username: user.username, isOwner: true, lastAction: null },
                        {
                            id: memberId,
                            username: 'Jamie',
                            isOwner: false,
                            lastAction: { amount, at: new Date(now - 5000).toISOString() },
                        },
                    ],
                }),
            ).as('members');
            openHome(user);
            cy.get(`[data-testid="counter-${counterId}-presence"]`).should('have.attr', 'stroke', '#70c8e3');
            cy.get(`[data-testid="counter-${counterId}-members"]`).click();
            cy.wait('@members');
            const row = `[data-testid="counter-member-${memberId}"]`;
            cy.get(row).should('contain.text', '+1').and('contain.text', '5s ago');
            cy.get(`[data-testid="counter-member-${memberId}-presence"]`).should('have.attr', 'aria-label', 'Online');
            cy.tick(1000);
            cy.get(row).should('contain.text', '5s ago');
            cy.then(() => {
                online = false;
                amount = -0.5;
            });
            // The real socket carries a membership invalidation to the mounted popup.
            cy.request('POST', '/users/username', { username: user.username });
            cy.get(row).should('contain.text', '−0.5').and('contain.text', '5s ago');
            cy.get(`[data-testid="counter-member-${memberId}-presence"]`).should('have.attr', 'aria-label', 'Offline');
            cy.get(`[data-testid="counter-${counterId}-presence"]`).should('have.attr', 'stroke', '#b8c0c8');
            cy.get('[data-testid="counter-members-close"]').click();
            cy.get('[data-testid="counter-members-dialog"]').should('not.exist');
            cy.get(`[data-testid="counter-${counterId}-members"]`).click();
            cy.wait('@members');
            cy.get(row).should('contain.text', '6s ago');
        });
    });

    for (const isOwner of [true, false]) {
        it(
            isOwner
                ? 'reveals removal with a swipe, confirms it, and retains the participant after a failed request'
                : 'does not offer removal to a participant',
            () => {
                signIn(`reader_${crypto.randomUUID().replaceAll('-', '')}`).then((user) => {
                    const counterId = crypto.randomUUID();
                    const ownerId = isOwner ? user.id : crypto.randomUUID();
                    const memberId = isOwner ? crypto.randomUUID() : user.id;
                    const otherMemberId = crypto.randomUUID();
                    let removed = false;
                    let attempts = 0;
                    cy.intercept('GET', '**/counters', {
                        body: {
                            success: true,
                            data: {
                                counters: [
                                    {
                                        id: counterId,
                                        title: 'Water',
                                        count: 10,
                                        increment: 1,
                                        type: 'SHARED',
                                        userId: ownerId,
                                        shares: [memberId, otherMemberId].map((userId) => ({
                                            userId,
                                            status: 'ACCEPTED',
                                        })),
                                    },
                                ],
                            },
                        },
                    });
                    cy.intercept('GET', `**/counters/${counterId}/members`, (req) =>
                        req.reply({
                            success: true,
                            data: [
                                { id: ownerId, username: 'Alex', isOwner: true, lastAction: null },
                                ...(removed
                                    ? []
                                    : [{ id: memberId, username: 'Jamie', isOwner: false, lastAction: null }]),
                                { id: otherMemberId, username: 'Taylor', isOwner: false, lastAction: null },
                            ],
                        }),
                    );
                    cy.intercept('DELETE', `**/counters/${counterId}/members/${memberId}`, (req) => {
                        if (++attempts === 1) req.reply({ statusCode: 503, body: { success: false } });
                        else {
                            removed = true;
                            req.reply({ success: true });
                        }
                    }).as('removeParticipant');
                    openHome(user);
                    cy.get(`[data-testid="counter-${counterId}-members"]`).click();
                    const row = `[data-testid="counter-member-${memberId}"]`;
                    const remove = `[data-testid="counter-member-${memberId}-remove"]`;
                    swipeLeft(ownerId);
                    cy.get(`[data-testid="counter-member-${ownerId}-remove"]`).should('not.exist');
                    if (!isOwner) {
                        for (const id of [memberId, otherMemberId]) {
                            swipeLeft(id);
                            cy.get(`[data-testid="counter-member-${id}-remove"]`).should('not.exist');
                        }
                        cy.get('[data-testid="participant-remove-confirm"]').should('not.exist');
                        cy.get('@removeParticipant.all').should('have.length', 0);
                        return;
                    }
                    swipeLeft(memberId);
                    // A short swipe reveals Remove without opening confirmation or sending a request.
                    cy.get('[data-testid="participant-remove-confirm"]').should('not.exist');
                    cy.get('@removeParticipant.all').should('have.length', 0);
                    cy.get(remove).click();
                    cy.get('[data-testid="participant-remove-confirm"]').should('be.visible');
                    cy.get('[data-testid="participant-remove-cancel"]').click();
                    cy.get(row).should('be.visible');
                    cy.get('@removeParticipant.all').should('have.length', 0);
                    cy.get(row).click('right');
                    cy.get(row).should(($row) => {
                        const list = $row[0].ownerDocument.querySelector('[data-testid="counter-members-list"]')!;
                        expect(
                            $row[0].getBoundingClientRect().right,
                            'tapping the row closes its action',
                        ).to.be.closeTo(list.getBoundingClientRect().right, 1);
                    });
                    swipeLeft(memberId, 0.8);
                    cy.get('[data-testid="participant-remove-confirm"]').should('be.visible');
                    cy.get('@removeParticipant.all').should('have.length', 0);
                    cy.get('[data-testid="participant-remove-cancel"]').click();
                    // Keyboard focus reveals the same action without a swipe gesture.
                    cy.get(remove).focus().should('have.focus');
                    for (const type of ['keyDown', 'keyUp']) {
                        cy.then(() =>
                            Cypress.automation('remote:debugger:protocol', {
                                command: 'Input.dispatchKeyEvent',
                                params: { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
                            }),
                        );
                    }
                    cy.get('[data-testid="participant-remove-confirm"]').should('be.visible');
                    cy.get('[data-testid="participant-remove-submit"]').click();
                    cy.wait('@removeParticipant').its('response.statusCode').should('eq', 503);
                    cy.get('[data-testid="participant-remove-error"]').should('be.visible');
                    cy.get(row).should('exist');
                    cy.get('[data-testid="participant-remove-submit"]').click();
                    cy.wait('@removeParticipant').its('response.statusCode').should('eq', 200);
                    cy.get('[data-testid="participant-remove-confirm"]').should('not.exist');
                    cy.get(row).should('not.exist');
                    cy.get(`[data-testid="counter-member-${ownerId}"]`).should('be.visible');
                    cy.get(`[data-testid="counter-member-${otherMemberId}"]`).should('be.visible');
                });
            },
        );
    }
});
