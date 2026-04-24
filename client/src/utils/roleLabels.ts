export function roleLabel(role?: string): string {
  switch (role) {
    case "owner":
      return "Workspace Lead";
    case "reviewer":
      return "Review Specialist";
    case "contributor":
      return "Operations Member";
    case "observer":
      return "Read-Only Viewer";
    default:
      return role ?? "Unknown";
  }
}

