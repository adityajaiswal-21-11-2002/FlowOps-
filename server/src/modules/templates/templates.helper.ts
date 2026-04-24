import { ValidationError } from "../../utils/errors";

export function validateTemplateDefinition(
  states: Array<{ name: string; is_initial: boolean; is_terminal: boolean }>,
  transitions: Array<{
    from_state: string;
    to_state: string;
    requires_approval: boolean;
    approval_strategy: string;
    quorum_count?: number;
  }>,
): void {
  const initialStates = states.filter((s) => s.is_initial);
  if (initialStates.length !== 1) {
    throw new ValidationError("Template must have exactly one initial state");
  }

  const terminalStates = states.filter((s) => s.is_terminal);
  if (terminalStates.length < 1) {
    throw new ValidationError("Template must have at least one terminal state");
  }

  const stateNames = new Set(states.map((s) => s.name));
  const outgoingByState = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  for (const state of states) {
    outgoingByState.set(state.name, 0);
    adjacency.set(state.name, []);
  }

  for (const t of transitions) {
    if (!stateNames.has(t.from_state)) {
      throw new ValidationError(
        `Transition references unknown state: ${t.from_state}`,
      );
    }
    if (!stateNames.has(t.to_state)) {
      throw new ValidationError(
        `Transition references unknown state: ${t.to_state}`,
      );
    }
    if (t.from_state === t.to_state) {
      throw new ValidationError("Self-loops are not allowed");
    }
    if (t.requires_approval && t.approval_strategy === "none") {
      throw new ValidationError(
        "Approval strategy must be set when requires_approval is true",
      );
    }
    if (t.approval_strategy === "quorum" && !t.quorum_count) {
      throw new ValidationError(
        "quorum_count is required when strategy is quorum",
      );
    }

    outgoingByState.set(t.from_state, (outgoingByState.get(t.from_state) ?? 0) + 1);
    adjacency.get(t.from_state)!.push(t.to_state);
  }

  for (const state of states) {
    if (!state.is_terminal && (outgoingByState.get(state.name) ?? 0) === 0) {
      throw new ValidationError(
        `Non-terminal state '${state.name}' must have at least one outgoing transition`,
      );
    }
  }

  const initialState = initialStates[0]!;
  const visited = new Set<string>([initialState.name]);
  const queue: string[] = [initialState.name];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adjacency.get(current) ?? [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  for (const state of states) {
    if (!visited.has(state.name)) {
      throw new ValidationError(
        `State '${state.name}' is unreachable from initial state '${initialState.name}'`,
      );
    }
  }
}
