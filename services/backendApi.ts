type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export type BasicAuth = {
  username: string;
  password: string;
};

/**
 * Credenciais "baleiras": a sesión vai na cookie HttpOnly que fixa o backend
 * tras o login, polo que non se envía cabeceira Authorization.
 */
export const SESSION_AUTH: BasicAuth = { username: '', password: '' };

const toBasicAuthHeader = (auth: BasicAuth): string | null => {
  if (!auth.username && !auth.password) return null;
  const bytes = new TextEncoder().encode(`${auth.username}:${auth.password}`);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const token = btoa(binary);
  return `Basic ${token}`;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const isMaintenanceError = (err: unknown): boolean =>
  err instanceof ApiError && err.status === 503 && err.code === 'MAINTENANCE';

const request = async <T>(path: string, method: HttpMethod, body?: unknown, auth?: BasicAuth): Promise<T> => {
  const authHeader = auth ? toBasicAuthHeader(auth) : null;
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      // Con FormData o navegador pon o Content-Type (con boundary) por si só.
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let code: string | undefined;
    try {
      code = JSON.parse(text)?.error?.code;
    } catch {
      code = undefined;
    }
    throw new ApiError(text || `HTTP ${res.status}`, res.status, code);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return undefined as T;
  }

  const text = await res.text().catch(() => '');
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
};

export type BackendMenuResponse = {
  id: string;
  updatedAt: string;
  currency: string;
  food: Array<{ id: string; name: string; description?: string | null; category?: string | null; price?: number | null; tags?: string[]; isActive?: boolean; imageUrl?: string | null }>;
  wines: Array<{
    id: string;
    name: string;
    description?: string | null;
    category?: string | null;
    region?: string | null;
    wineType?: string | null;
    grapes?: string | null;
    glassPrice?: number | null;
    bottlePrice?: number | null;
    isActive?: boolean;
    imageUrl?: string | null;
  }>;
};

export type BackendMenuCategoriesQueryCategory = 'vino' | 'cocina' | 'adega';

export type BackendAdminMenuCategoryNode = {
  id?: number;
  category: string;
  subcategory: string | null;
  orden: number;
  nameEs?: string | null;
  nameEn?: string | null;
  itemCount?: number | null;
  children: Array<BackendAdminMenuCategoryNode>;
};

export type BackendNavItem = {
  key: string;
  visible?: boolean;
  labelGl?: string | null;
  labelEs?: string | null;
  labelEn?: string | null;
};

export type BackendMenuCategoryNode = {
  category: string;
  subcategory: string | null;
  orden: number;
  nameEs?: string | null;
  nameEn?: string | null;
  children: Array<BackendMenuCategoryNode>;
};

export type BackendAvailabilityResponse = {
  date: string;
  partySize: number;
  timezone: string;
  slots: Array<{ time: string; available: boolean; reason?: string | null }>;
};

export type BackendAvailabilityRangeResponse = {
  fromDate: string;
  toDate: string;
  partySize: number;
  timezone: string;
  days: Array<BackendAvailabilityResponse>;
};

export type BackendReservationOut = {
  id: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED';
  date: string;
  time: string;
  partySize: number;
  customer: { name: string; phone?: string | null; email?: string | null };
  notes?: string | null;
  createdAt: string;
};

export type BackendAdminReservationItem = BackendReservationOut;

export type BackendAdminProjectContactItem = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  subject: string;
  message: string;
  consent?: boolean;
  source?: string | null;
  read?: boolean;
  isRead?: boolean;
  proposalTitle?: string | null;
  proposalDiscipline?: string | null;
  proposalDescription?: string | null;
  proposalBio?: string | null;
  proposalSocials?: string | null;
  proposalHasFile?: boolean | null;
  proposalFileBase64?: string | null;
  createdAt: string;
};

export type BackendAdminProjectContactListResponse = {
  items: Array<BackendAdminProjectContactItem>;
};

export type BackendAdminProjectContactStatsResponse = {
  total: number;
  unread: number;
};

export type BackendPublicConfigItem = {
  key: string;
  value: string;
};

export type BackendAdminConfigItem = {
  key: string;
  value: string;
};

export type BackendAdminConfigListResponse = {
  items: Array<BackendAdminConfigItem>;
};

export type BackendAdminCustomerItem = {
  id: number;
  name: string;
  phone: string;
  email: string;
  reservationCount: number;
  createdAt: string;
  updatedAt: string;
};

export type BackendEventPublicItem = {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string | null;
  timezone?: string;
  description: string;
  category: string;
  imageUrl?: string;
  locationName?: string | null;
  isPublished?: boolean;
};

export type BackendEventPublicListResponse = {
  items: Array<BackendEventPublicItem>;
  nextCursor?: string | null;
};

export type SiteFileInfo = { key: string; filename: string; contentType: string; sizeBytes: number; url: string; updatedAt: string };

export type AnalyticsRow = { key: string; views: number; visitors: number };
export type AnalyticsSummary = {
  days: number;
  views: number;
  visitors: number;
  viewsPrev: number;
  visitorsPrev: number;
  viewsToday: number;
  visitorsToday: number;
  onlineNow: number;
  daily: Array<{ date: string; views: number; visitors: number }>;
  sections: AnalyticsRow[];
  pages: AnalyticsRow[];
  referrers: AnalyticsRow[];
  devices: AnalyticsRow[];
  browsers: AnalyticsRow[];
  languages: AnalyticsRow[];
};

export type BackendEventAdminItem = {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string | null;
  timezone?: string;
  description: string;
  category: string;
  imageUrl?: string;
  locationName?: string | null;
  isPublished?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type BackendEventAdminListResponse = {
  items: Array<BackendEventAdminItem>;
  nextCursor?: string | null;
};

export type BackendEventCreatePayload = {
  title: string;
  dateStart: string;
  dateEnd?: string | null;
  timezone?: string;
  description: string;
  category: string;
  imageUrl: string;
  locationName?: string | null;
  isPublished?: boolean;
};

export type BackendEventUpdatePayload = BackendEventCreatePayload;

const extractPublicEventList = (res: BackendEventPublicListResponse | Array<BackendEventPublicItem>): Array<BackendEventPublicItem> => {
  if (Array.isArray(res)) return res;
  return Array.isArray(res.items) ? res.items : [];
};

const extractAdminEventList = (res: BackendEventAdminListResponse | Array<BackendEventAdminItem>): Array<BackendEventAdminItem> => {
  if (Array.isArray(res)) return res;
  return Array.isArray(res.items) ? res.items : [];
};

const extractAdminConfigList = (
  res: BackendAdminConfigListResponse | Array<BackendAdminConfigItem>
): Array<BackendAdminConfigItem> => {
  if (Array.isArray(res)) return res;
  return Array.isArray(res.items) ? res.items : [];
};

/** Extrae a mensaxe lexible dun erro da API (`{"detail": "..."}`). */
export const apiErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof ApiError) {
    try {
      const detail = JSON.parse(err.message)?.detail;
      if (typeof detail === 'string' && detail) return detail;
    } catch {
      // non era JSON
    }
  }
  return fallback;
};

export type BackendPhoto = {
  id: number;
  uid: string;
  filename: string;
  width: number;
  height: number;
  sizeBytes: number;
  folderId: number | null;
  isCover: boolean;
  isHidden?: boolean;
  coverOrder: number;
  url: string;
  thumbUrl: string;
  createdAt: string;
};

export type BackendPhotoFolder = { id: number; name: string; position: number; isPublic: boolean; isDefault?: boolean; count: number };

export type BackendPublicPhoto = { id: string; folderId: number | null; width: number; height: number; url: string; thumbUrl: string };

export type BackendGallery = {
  folders: Array<{ id: number; name: string; count: number }>;
  photos: Array<BackendPublicPhoto>;
  /** Carpeta que se abre por defecto (null = todas as fotos). */
  defaultFolderId?: number | null;
};

export type BackendEventCategory = {
  id: number;
  name: string;
  nameEs?: string | null;
  nameEn?: string | null;
  position: number;
  eventCount: number;
};

export type BackendSiteStatus = {
  maintenance: boolean;
  message?: string | null;
  adminPreview: boolean;
};

export type BackendSession = {
  authenticated: boolean;
  username?: string | null;
};

export const backendApi = {
  getStatus: () => request<BackendSiteStatus>('/api/v1/status', 'GET'),
  getGallery: () => request<BackendGallery>('/api/v1/gallery', 'GET'),
  getCovers: () => request<Array<BackendPublicPhoto>>('/api/v1/covers', 'GET'),
  getNav: () => request<Array<BackendNavItem>>('/api/v1/nav', 'GET'),
  getEventCategories: () => request<Array<BackendEventCategory>>('/api/v1/event-categories', 'GET'),
  session: {
    login: (auth: BasicAuth) => request<BackendSession>('/api/v1/auth/session', 'POST', undefined, auth),
    check: () => request<BackendSession>('/api/v1/auth/session', 'GET'),
    logout: () => request<BackendSession>('/api/v1/auth/session', 'DELETE'),
  },
  getMenu: () => request<BackendMenuResponse>('/api/v1/menu', 'GET'),
  getMenuCategories: (category: BackendMenuCategoriesQueryCategory) =>
    request<Array<BackendMenuCategoryNode>>(
      `/api/v1/menu/categories?category=${encodeURIComponent(category === 'adega' ? 'adega' : category)}`,
      'GET'
    ),
  getConfig: () => request<Array<BackendPublicConfigItem>>('/api/v1/config', 'GET'),
  getEvents: () => request<BackendEventPublicListResponse>('/api/v1/events', 'GET').then(extractPublicEventList),
  getSchedule: (from_?: string, to?: string) => {
    const qs = new URLSearchParams();
    if (from_) qs.set('from_', from_);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<any>(`/api/v1/schedule${suffix}`, 'GET');
  },
  getAvailability: (date: string, partySize: number) => request<BackendAvailabilityResponse>(`/api/v1/availability?date=${encodeURIComponent(date)}&partySize=${encodeURIComponent(String(partySize))}`, 'GET'),
  getAvailabilityRange: (partySize: number, limitDays: number) =>
    request<BackendAvailabilityRangeResponse>(
      `/api/v1/availability?partySize=${encodeURIComponent(String(partySize))}&limitDays=${encodeURIComponent(String(limitDays))}`,
      'GET'
    ),
  getReservation: (id: string) => request<BackendReservationOut>(`/api/v1/reservations/${encodeURIComponent(id)}`, 'GET'),
  createReservation: (payload: { date: string; time: string; partySize: number; customer: { name: string; phone?: string; email: string }; notes?: string }) =>
    request<BackendReservationOut>('/api/v1/reservations', 'POST', payload),
  cancelReservation: (id: string, reason?: string) => request<BackendReservationOut>(`/api/v1/reservations/${encodeURIComponent(id)}/cancel`, 'POST', { reason: reason ?? null }),
  contactProjects: (payload: {
    name: string;
    email: string;
    phone?: string;
    company?: string;
    subject: string;
    message: string;
    consent?: boolean;
    source?: string;
    proposalTitle?: string;
    proposalDiscipline?: string;
    proposalDescription?: string;
    proposalBio?: string;
    proposalSocials?: string;
    proposalHasFile?: boolean;
    proposalFileBase64?: string;
  }) =>
    request<{ id: string; status: 'RECEIVED' }>('/api/v1/contacts/projects', 'POST', payload),

  getSiteFiles: () => request<Array<SiteFileInfo>>('/api/v1/site-files', 'GET'),

  admin: {
    uploadSiteFile: (auth: BasicAuth, key: string, file: Blob, filename: string) => {
      const form = new FormData();
      form.append('file', file, filename);
      return request<SiteFileInfo>(`/api/v1/admin/site-files/${encodeURIComponent(key)}`, 'POST', form, auth);
    },
    deleteSiteFile: (auth: BasicAuth, key: string) => request<void>(`/api/v1/admin/site-files/${encodeURIComponent(key)}`, 'DELETE', undefined, auth),
    analyticsSummary: (auth: BasicAuth, days: number) =>
      request<AnalyticsSummary>(`/api/v1/admin/analytics/summary?days=${days}`, 'GET', undefined, auth),
    listPhotos: (auth: BasicAuth) => request<Array<BackendPhoto>>('/api/v1/admin/photos', 'GET', undefined, auth),
    /** Foto dun prato/viño: ficheiro interno con URL propia, que non sae na galería. */
    uploadMenuImage: (auth: BasicAuth, file: Blob, filename: string) => {
      const form = new FormData();
      form.append('file', file, filename);
      return request<{ url: string; thumbUrl: string }>('/api/v1/admin/menu/image', 'POST', form, auth);
    },
    uploadPhoto: (auth: BasicAuth, file: Blob, filename: string, folderId: number | null, hidden = false) => {
      const form = new FormData();
      form.append('file', file, filename);
      if (hidden) form.append('hidden', 'true');
      if (folderId !== null) form.append('folder_id', String(folderId));
      return request<BackendPhoto>('/api/v1/admin/photos', 'POST', form, auth);
    },
    updatePhoto: (auth: BasicAuth, id: number, payload: { folderId?: number | null; filename?: string; isHidden?: boolean }) =>
      request<BackendPhoto>(`/api/v1/admin/photos/${id}`, 'PUT', payload, auth),
    setPhotosVisibility: (auth: BasicAuth, ids: number[], hidden: boolean) =>
      request<{ updated: number }>('/api/v1/admin/photos/visibility', 'POST', { ids, hidden }, auth),
    movePhotos: (auth: BasicAuth, ids: number[], folderId: number | null) =>
      request<{ moved: number }>('/api/v1/admin/photos/move', 'POST', { ids, folderId }, auth),
    deletePhotos: (auth: BasicAuth, ids: number[]) =>
      request<{ deleted: number }>('/api/v1/admin/photos/delete', 'POST', { ids }, auth),
    setCovers: (auth: BasicAuth, ids: number[]) => request<Array<BackendPhoto>>('/api/v1/admin/covers', 'PUT', { ids }, auth),
    listPhotoFolders: (auth: BasicAuth) => request<Array<BackendPhotoFolder>>('/api/v1/admin/photo-folders', 'GET', undefined, auth),
    createPhotoFolder: (auth: BasicAuth, name: string, isPublic = true) =>
      request<BackendPhotoFolder>('/api/v1/admin/photo-folders', 'POST', { name, isPublic }, auth),
    updatePhotoFolder: (auth: BasicAuth, id: number, payload: { name?: string; isPublic?: boolean; isDefault?: boolean }) =>
      request<BackendPhotoFolder>(`/api/v1/admin/photo-folders/${id}`, 'PUT', payload, auth),
    deletePhotoFolder: (auth: BasicAuth, id: number) => request<void>(`/api/v1/admin/photo-folders/${id}`, 'DELETE', undefined, auth),
    listEventCategories: (auth: BasicAuth) =>
      request<Array<BackendEventCategory>>('/api/v1/admin/event-categories', 'GET', undefined, auth),
    createEventCategory: (auth: BasicAuth, payload: { name: string; nameEs?: string; nameEn?: string }) =>
      request<BackendEventCategory>('/api/v1/admin/event-categories', 'POST', payload, auth),
    updateEventCategory: (auth: BasicAuth, id: number, payload: { name: string; nameEs?: string; nameEn?: string }) =>
      request<BackendEventCategory>(`/api/v1/admin/event-categories/${id}`, 'PUT', payload, auth),
    deleteEventCategory: (auth: BasicAuth, id: number) =>
      request<void>(`/api/v1/admin/event-categories/${id}`, 'DELETE', undefined, auth),
    reorderEventCategories: (auth: BasicAuth, ids: number[]) =>
      request<Array<BackendEventCategory>>('/api/v1/admin/event-categories/order', 'PUT', { ids }, auth),
    listConfig: (auth: BasicAuth) =>
      request<BackendAdminConfigListResponse | Array<BackendAdminConfigItem>>('/api/v1/admin/config', 'GET', undefined, auth).then(extractAdminConfigList),
    setConfig: (auth: BasicAuth, key: string, value: string) =>
      request<{ key: string; value: string }>(`/api/v1/admin/config/${encodeURIComponent(key)}`, 'PUT', { key, value }, auth),
    deleteMenuItem: (auth: BasicAuth, itemId: string) => request<void>(`/api/v1/admin/menu/${encodeURIComponent(itemId)}`, 'DELETE', undefined, auth),
    updateMenuItem: (auth: BasicAuth, itemId: string, payload: Record<string, unknown>) =>
      request<void>(`/api/v1/admin/menu/${encodeURIComponent(itemId)}`, 'PUT', payload, auth),
    listProjectContacts: (auth: BasicAuth, limit = 100, offset = 0) =>
      request<BackendAdminProjectContactListResponse>(
        `/api/v1/admin/contacts/projects?limit=${encodeURIComponent(String(limit))}&offset=${encodeURIComponent(String(offset))}`,
        'GET',
        undefined,
        auth
      ),
    markProjectContactUnread: (auth: BasicAuth, id: string) =>
      request<void>(`/api/v1/admin/contacts/projects/${encodeURIComponent(id)}/unread`, 'POST', undefined, auth),
    deleteProjectContact: (auth: BasicAuth, id: string) =>
      request<void>(`/api/v1/admin/contacts/projects/${encodeURIComponent(id)}`, 'DELETE', undefined, auth),
    /** Arquivo adxunto dunha proposta (só se pide ao abrila, non vai na lista). */
    downloadProjectContactFile: async (auth: BasicAuth, id: string): Promise<{ blob: Blob; filename: string }> => {
      const authHeader = toBasicAuthHeader(auth);
      const res = await fetch(`/api/v1/admin/contacts/projects/${encodeURIComponent(id)}/file`, {
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'XMLHttpRequest', ...(authHeader ? { Authorization: authHeader } : {}) },
      });
      if (!res.ok) throw new ApiError(await res.text().catch(() => ''), res.status);
      const m = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '');
      return { blob: await res.blob(), filename: m?.[1] || `proposta_${id}` };
    },
    getProjectContactsStats: (auth: BasicAuth) =>
      request<BackendAdminProjectContactStatsResponse>('/api/v1/admin/contacts/projects/stats', 'GET', undefined, auth),
    markProjectContactRead: (auth: BasicAuth, id: string) =>
      request<void>(`/api/v1/admin/contacts/projects/${encodeURIComponent(id)}/read`, 'POST', undefined, auth),
    listEvents: (auth: BasicAuth) => request<BackendEventAdminListResponse>('/api/v1/admin/events?limit=100', 'GET', undefined, auth).then(extractAdminEventList),
    createEvent: (auth: BasicAuth, payload: BackendEventCreatePayload) => request<{ id: string }>('/api/v1/admin/events', 'POST', payload, auth),
    updateEvent: (auth: BasicAuth, id: string, payload: BackendEventUpdatePayload) =>
      request<void>(`/api/v1/admin/events/${encodeURIComponent(id)}`, 'PUT', payload, auth),
    deleteEvent: (auth: BasicAuth, id: string) => request<void>(`/api/v1/admin/events/${encodeURIComponent(id)}`, 'DELETE', undefined, auth),
    publishEvent: (auth: BasicAuth, id: string) => request<void>(`/api/v1/admin/events/${encodeURIComponent(id)}/publish`, 'POST', undefined, auth),
    unpublishEvent: (auth: BasicAuth, id: string) => request<void>(`/api/v1/admin/events/${encodeURIComponent(id)}/unpublish`, 'POST', undefined, auth),
    createFood: (
      auth: BasicAuth,
      payload: { name: string; description?: string; category?: string; price?: number; imageUrl?: string; isActive?: boolean }
    ) =>
      request<{ id: string }>('/api/v1/admin/menu/food', 'POST', payload, auth),
    createWine: (
      auth: BasicAuth,
      payload: {
        name: string;
        description?: string;
        category?: string;
        region?: string | null;
        wineType?: string | null;
        grapes?: string | null;
        glassPrice?: number | null;
        bottlePrice?: number | null;
        imageUrl?: string;
        isActive?: boolean;
      }
    ) => {
      return request<{ id: string }>('/api/v1/admin/menu/wines', 'POST', payload, auth);
    },
    listMenuCategories: (auth: BasicAuth) => request<Array<BackendAdminMenuCategoryNode>>('/api/v1/admin/menu/categories', 'GET', undefined, auth),
    createMenuCategory: (auth: BasicAuth, payload: { category: string; subcategory?: string | null; orden: number }) =>
      request<void>('/api/v1/admin/menu/categories', 'POST', payload, auth),
    updateMenuCategory: (auth: BasicAuth, id: number, payload: { subcategory?: string; nameEs?: string | null; nameEn?: string | null }) =>
      request<BackendAdminMenuCategoryNode>(`/api/v1/admin/menu/categories/${id}`, 'PUT', payload, auth),
    reorderMenuCategories: (auth: BasicAuth, ids: number[]) =>
      request<number[]>('/api/v1/admin/menu/categories/order', 'PUT', { ids }, auth),
    listNav: (auth: BasicAuth) => request<Array<BackendNavItem>>('/api/v1/admin/nav', 'GET', undefined, auth),
    updateNav: (auth: BasicAuth, items: BackendNavItem[]) =>
      request<Array<BackendNavItem>>('/api/v1/admin/nav', 'PUT', { items }, auth),
    deleteMenuCategory: (auth: BasicAuth, id: number | string) =>
      request<void>(`/api/v1/admin/menu/categories/${encodeURIComponent(String(id))}`, 'DELETE', undefined, auth),
    upsertScheduleDay: (auth: BasicAuth, payload: { date: string; open?: boolean; note?: string }) => {
      const qs = new URLSearchParams();
      qs.set('date', payload.date);
      if (payload.open !== undefined) qs.set('open', String(payload.open));
      if (payload.note) qs.set('note', payload.note);
      return request<any>(`/api/v1/admin/schedule/day?${qs.toString()}`, 'POST', undefined, auth);
    },
    addServiceWindow: (auth: BasicAuth, payload: { date: string; start: string; end: string }) => {
      const qs = new URLSearchParams();
      qs.set('date', payload.date);
      qs.set('start', payload.start);
      qs.set('end', payload.end);
      return request<any>(`/api/v1/admin/schedule/window?${qs.toString()}`, 'POST', undefined, auth);
    },

    deleteServiceWindowsByDate: (auth: BasicAuth, date: string) => {
      const qs = new URLSearchParams();
      qs.set('date', date);
      return request<void>(`/api/v1/admin/schedule/windows?${qs.toString()}`, 'DELETE', undefined, auth);
    },

    createReservation: (
      auth: BasicAuth,
      payload: {
        date: string;
        time: string;
        partySize: number;
        customer: { name: string; phone?: string | null; email?: string | null };
        notes?: string | null;
        status?: 'PENDING' | 'CONFIRMED';
        ignoreLimits?: boolean;
        sendEmail?: boolean;
      }
    ) => request<BackendReservationOut>('/api/v1/admin/reservations', 'POST', payload, auth),

    listReservations: (
      auth: BasicAuth,
      limit = 100,
      offset = 0,
      filters?: { q?: string; status?: string; scope?: 'upcoming' | 'past' | 'all'; dateFrom?: string; dateTo?: string; order?: 'asc' | 'desc' }
    ) => {
      const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (filters?.q?.trim()) qs.set('q', filters.q.trim());
      if (filters?.status) qs.set('status', filters.status);
      if (filters?.scope) qs.set('scope', filters.scope);
      if (filters?.dateFrom) qs.set('date_from', filters.dateFrom);
      if (filters?.dateTo) qs.set('date_to', filters.dateTo);
      if (filters?.order) qs.set('order', filters.order);
      return request<Array<BackendAdminReservationItem>>(`/api/v1/admin/reservations?${qs.toString()}`, 'GET', undefined, auth);
    },
    confirmReservation: (auth: BasicAuth, id: string) =>
      request<BackendAdminReservationItem>(
        `/api/v1/admin/reservations/${encodeURIComponent(id)}/confirm`,
        'POST',
        undefined,
        auth
      ),
    cancelReservation: (auth: BasicAuth, id: string, reason: string) =>
      request<BackendAdminReservationItem>(
        `/api/v1/admin/reservations/${encodeURIComponent(id)}/cancel`,
        'POST',
        { reason },
        auth
      ),
    listCustomers: (auth: BasicAuth, limit = 100, offset = 0) =>
      request<Array<BackendAdminCustomerItem>>(
        `/api/v1/admin/customers?limit=${encodeURIComponent(String(limit))}&offset=${encodeURIComponent(String(offset))}`,
        'GET',
        undefined,
        auth
      ),
  },
};
