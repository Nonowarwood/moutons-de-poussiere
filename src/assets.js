const BASE_URL = import.meta.env.BASE_URL;

export function assetUrl(path) {
  return path.startsWith('/') ? `${BASE_URL}${path.slice(1)}` : path;
}
