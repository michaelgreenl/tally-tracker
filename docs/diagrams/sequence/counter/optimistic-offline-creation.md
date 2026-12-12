### Offline/Optimistic Counter Creation

```mermaid
%%{
  init: {
    'theme': 'base',
    'themeVariables': {
      'primaryColor': '#202020',
      'primaryTextColor': '#fff',
      'primaryBorderColor': '#ffffff',
      'lineColor': '#00ff41',
      'secondaryColor': '#006100',
      'tertiaryColor': '#fff',
      'noteBkgColor': '#333',
      'noteTextColor': '#fff',
      'noteBorderColor': '#fff'
    }
  }
}%%

sequenceDiagram
    autonumber
    actor User
    participant View as Home Screen
    participant Store as Counter Context
    participant Queue as SyncQueue (AsyncStorage)
    participant Svc as CounterService
    participant Manager as SyncManager
    participant API as Backend

    User->>View: Click "Create Counter"
    View->>Store: createCounter({title: "My Title"})

    Store->>Store: Generate UUID (crypto.randomUUID)

    opt Reminder set
        Store->>Store: Save the reminder of the new ID first
        Note right of Store: A refused reminder ends the creation.
    end

    Note right of Store: 1. OPTIMISTIC UPDATE
    Store->>Store: Push to local array

    alt Authenticated user (!isGuest)
        par Save and queue at the same time
            Store->>Store: saveState() (Persist to Disk)
        and
            Store->>Svc: Service.create(counter)
            Svc->>Queue: Add "CREATE" Command
            Queue-->>Svc: Command Queued
        end
        Svc-)Manager: processQueue() (not awaited)
    else Guest user
        Store->>Store: saveState() (Persist to Disk)
        Store-->>Store: Skip CounterService.create()
        Note right of Store: Guest counters stay local<br/>and do not enter SyncQueue.
    end

    Store-->>View: Return Success
    View-->>User: Show new counter in list

    opt 2. BACKGROUND WORK (authenticated user)
        Manager->>Queue: get()
        Queue-->>Manager: Pending Commands
        Manager->>API: POST /counters (Payload + Idempotency Key)
        API-->>Manager: 201 Created or replayed response
        Manager->>Queue: remove(Command.id)
    end
```

New counters are personal. Starting sharing is a separate online action after pending writes finish.
The server creates the invite after checking ownership, email verification, and Premium access.
