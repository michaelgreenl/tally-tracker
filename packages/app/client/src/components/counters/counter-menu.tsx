import { ActionMenu } from '../shared/action-menu';

import type { PropsWithChildren } from 'react';

type CounterMenuProps = PropsWithChildren<{
    counterId: string;
    title: string;
    canShare: boolean;
    isOwner: boolean;
    busy: boolean;
    canReorder: boolean;
    // The history is on the server. A guest has none.
    hasHistory: boolean;
    onAction: (action: 'edit' | 'history' | 'reset' | 'share' | 'delete' | 'reorder') => void;
}>;

export function CounterMenu({
    counterId,
    title,
    canShare,
    isOwner,
    busy,
    canReorder,
    hasHistory,
    onAction,
    children,
}: CounterMenuProps) {
    return (
        <ActionMenu
            label={`Actions for ${title}`}
            testID={`counter-${counterId}`}
            actions={[
                { id: 'edit', label: 'Edit', systemImage: 'pencil', onPress: () => onAction('edit') },
                ...(hasHistory
                    ? [
                          {
                              id: 'history',
                              label: 'History',
                              systemImage: 'calendar' as const,
                              onPress: () => onAction('history'),
                          },
                      ]
                    : []),
                {
                    id: 'reset',
                    label: 'Reset',
                    systemImage: 'arrow.counterclockwise',
                    onPress: () => onAction('reset'),
                },
                {
                    id: 'share',
                    label: canShare && busy ? 'Sharing…' : 'Share',
                    subtitle: !canShare ? 'Premium' : undefined,
                    systemImage: 'square.and.arrow.up',
                    disabled: busy,
                    onPress: () => onAction('share'),
                },
                {
                    id: 'reorder',
                    label: 'Reorder',
                    systemImage: 'line.3.horizontal',
                    disabled: !canReorder,
                    onPress: () => onAction('reorder'),
                },
                {
                    id: 'delete',
                    label: isOwner ? 'Delete' : 'Leave',
                    systemImage: isOwner ? 'trash' : 'rectangle.portrait.and.arrow.right',
                    destructive: true,
                    onPress: () => onAction('delete'),
                },
            ]}
        >
            {children}
        </ActionMenu>
    );
}
