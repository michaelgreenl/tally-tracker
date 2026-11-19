import { ActionMenu } from '../shared/action-menu';

import type { PropsWithChildren } from 'react';

type CounterMenuProps = PropsWithChildren<{
    counterId: string;
    title: string;
    canShare: boolean;
    isOwner: boolean;
    busy: boolean;
    canReorder: boolean;
    canRemind: boolean;
    onAction: (action: 'edit' | 'reset' | 'share' | 'delete' | 'reorder' | 'reminder') => void;
}>;

export function CounterMenu({
    counterId,
    title,
    canShare,
    isOwner,
    busy,
    canReorder,
    canRemind,
    onAction,
    children,
}: CounterMenuProps) {
    return (
        <ActionMenu
            label={`Actions for ${title}`}
            testID={`counter-${counterId}`}
            actions={[
                { id: 'edit', label: 'Edit', systemImage: 'pencil', onPress: () => onAction('edit') },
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
                ...(canRemind
                    ? [
                          {
                              id: 'reminder',
                              label: 'Reminder',
                              systemImage: 'bell' as const,
                              onPress: () => onAction('reminder'),
                          },
                      ]
                    : []),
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
