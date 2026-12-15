export function marketUrl(id: string | null) {
  return id && /^[a-z0-9_-]{1,80}$/i.test(id) ? "/?market=" + encodeURIComponent(id) : "/";
}
