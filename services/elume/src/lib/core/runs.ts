/**
 * How many inspections this page has started (each `InspectEvent.inspect()` is one): a run's id,
 * so state kept across one run's renders never carries into the next, even of the same request.
 */
let runs = 0;
export const startRun = () => ++runs;
export const inspectionRun = () => runs;
