export function stateBadgeClass(stateName?: string): string {
  const normalized = (stateName ?? "").trim().toLowerCase();
  switch (normalized) {
    case "backlog":
      return "badge-gray";
    case "review":
      return "badge-yellow";
    case "approved":
      return "badge-blue";
    case "implemented":
      return "badge-green";
    case "rejected":
      return "badge-red";
    default:
      return "badge-gray";
  }
}

