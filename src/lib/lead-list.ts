export const PAGE_SIZE = 20;

export function listUrl(path: string, params: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  Object.entries({ ...params, ...patch }).forEach(([k, v]) => {
    // Empty from/to means "all time", so it has to stay in the URL.
    if (v || (v === "" && (k === "from" || k === "to"))) p.set(k, v);
  });
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}
