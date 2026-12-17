// Barcha so'rovlar Python gateway'ga (/api) boradi.

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const TOKEN_KEY = 'yolchi.token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

async function request(path, { method = 'GET', body, params } = {}) {
  const qs = params
    ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString()
    : '';
  let res;
  try {
    res = await fetch(`/api${path}${qs}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(tokenStore.get() ? { authorization: `Bearer ${tokenStore.get()}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Serverga ulanib bo'lmadi. Gateway (8000-port) ishlayotganini tekshiring.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.message ?? `Xatolik: ${res.status}`, data?.error?.details);
  }
  return data;
}

export const api = {
  stats: () => request('/stats'),
  regions: () => request('/regions'),
  region: (code) => request(`/regions/${code}`),
  stations: (params) => request('/stations', { params }),
  offices: (params) => request('/offices', { params }),
  cities: (transport) => request('/cities', { params: { transport } }),
  routes: (params) => request('/routes', { params }),
  route: (code) => request(`/routes/${code}`),
  routeTrips: (code, date) => request(`/routes/${code}/trips`, { params: { date } }),
  search: (params) => request('/search', { params }),
  departures: (params) => request('/departures', { params }),
  trip: (id, params) => request(`/trips/${id}`, { params }),
  book: (body) => request('/bookings', { method: 'POST', body }),
  booking: (code) => request(`/bookings/${code}`),
  cancelBooking: (code) => request(`/bookings/${code}/cancel`, { method: 'POST' }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  setRegion: (regionCode) => request('/auth/me/region', { method: 'PUT', body: { regionCode } }),
  myBookings: () => request('/me/bookings'),
};
