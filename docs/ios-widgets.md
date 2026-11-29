# iOS widgets

Tally includes two WidgetKit widgets on iOS 17 and later:

- **Counter:** Small and medium Home Screen widgets, plus read-only circular and rectangular Lock Screen counters. The circular counter shows its name above the count, without a metric. Choose a counter in Edit Widget. Home Screen buttons use its existing increment for each tap.
- **Progress:** A counter with a goal or a reset shows a progress line, for example "of 4 today". The medium widget shows this line below the controls. A metric does not move the controls, unless a large text size puts the metric below the top of the buttons. The small widget shows the goal and the period on two lines of one text size, below the count. The count and these lines are one group in the center of the column, and the increment is at the bottom. With a metric, the increment shows only when the counter has no goal and no reset. Large digits with two lines below them leave no room for the increment or a metric. Then the increment and the metric do not show, the two lines end at the bottom of the minus button, and the count is in the center of the space above them. Below a long count, the two lines are smaller than the digits. On the Lock Screen, a goal shows as a bar. A reset with no goal shows its period below the count of the rectangular counter. When space is short, the line drops the period and then shortens the goal, for example "of 10K". The small widget keeps the period and shortens the goal.
- **Open Tally:** Circular and rectangular Lock Screen shortcuts. They open `tally://home`.

Widget taps work with Tally closed. Open Tally to send those changes to the server. A counter with a reset returns to 0 at the start of its next period, also while Tally is closed. The extension uses the same reset rule as the app and the server. Remote changes reach widgets after the app refreshes. Widgets do not run a separate network or login client. Android and web do not expose these widgets.

## Signing and installation

The existing app remains `com.tallytracker.app`. The extension uses `com.tallytracker.app.widgets`. Both targets require the App Group `group.com.tallytracker.app`.

1. Confirm your Apple team can register App Groups. Complete any verification Apple requests.
2. Register the App Group. Enable it for both identifiers in the same Apple team.
3. Set `ios.appleTeamId` in the Expo configuration to that verified team.
4. Generate the iOS project. Build and install both targets together with updated profiles.
5. Open Tally once. Add a counter or sign in, then add the widgets through iOS.

A development-server reload cannot install an extension. This feature needs a new native build. The widget selector is account-specific. Select a counter again after changing accounts.

## Data handoff

The extension keeps registration in `TallyWidgets.swift`, actions in `WidgetIntents.swift`, and timelines in `WidgetProviders.swift`.
`WidgetViews.swift` owns layouts. `CounterText.swift` owns glyph alignment. Keep layout values in the views, not in the data layer.

`targets/tally-widgets/WidgetStore.swift` is shared by the extension and the local Expo module. The root `TallyWidgetBridge.podspec` includes both source locations without copying that store. The extension build comes from `@bacons/apple-targets`; native source stays outside generated `ios` files.

The store uses an App Group file, a cross-process lock, and atomic writes. Each tap saves its amount and a unique command ID with the widget count. It uses the same six-decimal range as the core counter model.

The app imports taps through its existing serialized counter writes. Counts and import receipts commit together before commands enter the existing sync queue. The app acknowledges a widget tap only after both writes succeed. Retries keep the command ID, so server idempotency still applies. Guest taps stay local and use the existing guest-account consolidation.

Server processing waits until the native journal acknowledges the handoff. This prevents server retries from taking ownership too early.

Conflicting widget taps remain stored if another device reaches the counter limit. Decrease the count or delete the counter in Tally to resolve them.

No passwords, tokens, or share links enter the App Group. Session changes hide widget counter data. Account deletion also removes that account's pending widget taps. Counter content uses system privacy redaction, including on the Lock Screen. The separate Open Tally shortcut has no counter data.

## Verification

From `packages/app/client`, run `bun test:widgets` on a Mac with Xcode. This checks concurrent native writers, decimal counts, acknowledgement, account isolation, and the iOS widget types. The regular client tests check interrupted app imports and their integration with the sync queue.

Before release, check these on a signed phone build:

1. Add small and medium widgets. Choose different counters, including a shared counter.
2. Tap plus and minus with Tally closed and without network access. Open Tally and check the exact total.
3. Restore network access. Check that another signed-in device receives the total once.
4. Change the increment in Tally. Confirm the next widget tap uses it.
5. Test long names, large text, VoiceOver, tinted widgets, and Reduce Motion.
6. Delete a selected counter, sign out, and switch accounts. Old widgets must not change another account.
7. Set a goal and a daily reset. Check the progress line on each Home Screen size and the goal bar on each Lock Screen size. Close Tally, and check that the count returns to 0 after midnight.
8. Use the Lock Screen shortcuts and both counter sizes. Confirm that they open Tally after the system unlock step. Check the selected name and count, plus the rectangular counter's metric. Check redaction while locked.

Automated checks do not prove native appearance.
