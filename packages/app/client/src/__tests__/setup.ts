// React runs state updates in act() without a warning only when this flag is set.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
