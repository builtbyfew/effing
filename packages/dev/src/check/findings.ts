/**
 * Something `effing render` found in a fn's output. An error is a render that
 * fails or comes out wrong; a warning is one that likely isn't what was meant.
 */
export type Finding = {
  severity: "error" | "warning";
  message: string;
};

export function error(message: string): Finding {
  return { severity: "error", message };
}

export function warning(message: string): Finding {
  return { severity: "warning", message };
}
