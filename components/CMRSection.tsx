import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useState } from 'react';
import { Reservation, MenuItem, EventItem, ProjectProposal, EventCategory } from '../types';
import { COLORS } from '../constants';
import { safeExternalUrl } from './AddressLink';
import GalleryAdmin from './GalleryAdmin';
import EventCategoriesAdmin from './EventCategoriesAdmin';
import MenuTagsAdmin from './MenuTagsAdmin';
import NavAdmin from './NavAdmin';
import ScheduleEditor from './ScheduleEditor';
import SiteIconAdmin from './SiteIconAdmin';
import AnalyticsAdmin from './AnalyticsAdmin';
import SiteFileAdmin from './SiteFileAdmin';
import ReservationCreateAdmin from './ReservationCreateAdmin';
import ReservationRulesAdmin, { RESERVATION_RULE_KEYS } from './ReservationRulesAdmin';
import GalleryPicker from './GalleryPicker';
import { prepareImageForUpload } from '../services/imageUpload';
import { ApiError, apiErrorMessage, backendApi, BasicAuth, SESSION_AUTH, BackendAdminMenuCategoryNode, BackendAdminReservationItem, BackendAdminCustomerItem, BackendAvailabilityRangeResponse } from '../services/backendApi';

interface CMRSectionProps {
  reservations: Reservation[];
  onUpdateStatus: (id: string, status: 'confirmed' | 'cancelled') => void;
  foodMenu: MenuItem[];
  setFoodMenu: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  wineMenu: MenuItem[];
  setWineMenu: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  events: EventItem[];
  setEvents: React.Dispatch<React.SetStateAction<EventItem[]>>;
  proposals: ProjectProposal[];
  setProposals: React.Dispatch<React.SetStateAction<ProjectProposal[]>>;
  onExit: () => void;
  onSessionChange?: (authenticated: boolean) => void;
}

const MAINTENANCE_KEY = 'modo-mantenimiento';
const MAINTENANCE_MESSAGE_KEY = 'mensaje-mantenimiento';
const RESERVATIONS_KEY = 'reserva-activa';
// Axuda que se amosa no CRM baixo cada clave de configuración.
const CONFIG_DESCRIPTIONS: Record<string, string> = {
  'direccion': 'Enderezo en texto que se amosa na web (reservas, pé de páxina e páxina de mantemento).',
  'url-google-maps': 'Ligazón de Google Maps do local. En Google Maps: Compartir → Copiar ligazón (https://maps.app.goo.gl/...). Baleira = enderezo sen ligazón.',
  'telefono-contacto': 'Teléfono de contacto que se amosa na web.',
  'mail-contacto': 'Correo electrónico de contacto que se amosa na web.',
  'horario-cocina': 'Horario da cociña. Amósase na carta (apartado Cociña) e en Reservas. Separa as liñas con | (ex: Mar–Dom 13:30–16:00 | Ven–Sáb 20:30–23:30). Baleiro = non se amosa.',
  'horario': 'Horario da portada. Separa as liñas con | (ex: Mar–Xov 19:00–00:00 | Ven–Sáb 13:00–02:00).',
  'reserva-activa': 'true / false: activa ou desactiva o formulario de reservas.',
  'modo-mantenimiento': 'true / false: pecha a web ao público (mellor co interruptor de arriba).',
  'mensaje-mantenimiento': 'Mensaxe da páxina de mantemento.',
  'url-img-hone': 'URL da imaxe de fondo da portada.',
  'url-hone': 'URL pública da web (úsase nas ligazóns dos correos).',
};

const isTruthyConfig = (raw: string | undefined | null) =>
  ['true', '1', 'si', 'sí', 'yes', 'on'].includes(String(raw ?? '').trim().toLowerCase());

const CMRSection: React.FC<CMRSectionProps> = ({ 
    reservations, 
    onUpdateStatus, 
    foodMenu, setFoodMenu,
    wineMenu, setWineMenu,
    events, setEvents,
    proposals, setProposals,
    onExit,
    onSessionChange,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [siteMaintenance, setSiteMaintenance] = useState<boolean | null>(null);
  const [maintenanceMessageDraft, setMaintenanceMessageDraft] = useState('');
  const [isTogglingFlag, setIsTogglingFlag] = useState<string | null>(null);
  const [flagError, setFlagError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [auth, setAuth] = useState<BasicAuth | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'reservations' | 'customers' | 'menu' | 'events' | 'proposals' | 'gallery' | 'analytics' | 'config'>('dashboard');

  const [serviceWindowDate, setServiceWindowDate] = useState('');
  const [serviceWindowDateEnd, setServiceWindowDateEnd] = useState('');
  const [useDateRange, setUseDateRange] = useState(false);

  const [serviceWindowStart, setServiceWindowStart] = useState('13:00');
  const [serviceWindowEnd, setServiceWindowEnd] = useState('16:00');
  
  const [serviceWindowStart2, setServiceWindowStart2] = useState('20:30');
  const [serviceWindowEnd2, setServiceWindowEnd2] = useState('23:30');
  const [useSecondShift, setUseSecondShift] = useState(false);

  const [isCreatingServiceWindow, setIsCreatingServiceWindow] = useState(false);
  const [serviceWindowMessage, setServiceWindowMessage] = useState<string>('');

  const [adminReservations, setAdminReservations] = useState<Array<BackendAdminReservationItem>>([]);
  const [isLoadingAdminReservations, setIsLoadingAdminReservations] = useState(false);
  const [adminReservationsMessage, setAdminReservationsMessage] = useState<string>('');

  const [availabilityRange, setAvailabilityRange] = useState<BackendAvailabilityRangeResponse | null>(null);
  const [isLoadingAvailabilityRange, setIsLoadingAvailabilityRange] = useState(false);
  const [availabilityRangeMessage, setAvailabilityRangeMessage] = useState<string>('');
  const [isDeletingServiceWindowsByDate, setIsDeletingServiceWindowsByDate] = useState<string | null>(null);

  const [projectContacts, setProjectContacts] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      phone?: string | null;
      company?: string | null;
      subject: string;
      message: string;
      consent?: boolean;
      source?: string | null;
      createdAt: string;
      read?: boolean;
      isRead?: boolean;
    }>
  >([]);
  const [isLoadingProjectContacts, setIsLoadingProjectContacts] = useState(false);
  const [selectedProjectContact, setSelectedProjectContact] = useState<null | {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    company?: string | null;
    subject: string;
    message: string;
    consent?: boolean;
    source?: string | null;
    createdAt: string;
  }>(null);

  const [projectContactsStats, setProjectContactsStats] = useState<{ total: number; unread: number } | null>(null);
  const [readProjectContactIds, setReadProjectContactIds] = useState<Record<string, true>>({});

  const [adminConfigItems, setAdminConfigItems] = useState<Array<{ key: string; value: string }>>([]);
  const [adminConfigDraft, setAdminConfigDraft] = useState<Record<string, string>>({});
  const [isLoadingAdminConfig, setIsLoadingAdminConfig] = useState(false);
  const [savingConfigKey, setSavingConfigKey] = useState<string | null>(null);

  // --- MENU MANAGEMENT STATE ---
  const [menuType, setMenuType] = useState<'food' | 'wine'>('food');
  const [editMenuIndex, setEditMenuIndex] = useState<number | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemRegion, setNewItemRegion] = useState('');
  const [newItemWineType, setNewItemWineType] = useState('');
  const [newItemGrapes, setNewItemGrapes] = useState('');
  const [newItemGlassPrice, setNewItemGlassPrice] = useState('');
  const [newItemBottlePrice, setNewItemBottlePrice] = useState('');
  const [newItemImage, setNewItemImage] = useState('');
  const [newItemAvailable, setNewItemAvailable] = useState(true);

  const [wineTypeOptions, setWineTypeOptions] = useState<Array<string>>([]);
  const [isLoadingWineTypeOptions, setIsLoadingWineTypeOptions] = useState(false);

  const [menuAvailableCategories, setMenuAvailableCategories] = useState<Array<string>>([]);
  const [isLoadingMenuAvailableCategories, setIsLoadingMenuAvailableCategories] = useState(false);

  const flattenMenuCategoryNodes = (nodes: Array<{ category: string; subcategory: string | null; orden: number; children: any[] }>): Array<string> => {
    const acc: Array<{ label: string; orden: number }> = [];

    const walk = (items: Array<{ category: string; subcategory: string | null; orden: number; children: any[] }>) => {
      items.forEach((n) => {
        const label = (n.subcategory ?? n.category ?? '').trim();
        if (label) {
          if (n.subcategory !== null || (!Array.isArray(n.children) || n.children.length === 0)) {
            acc.push({ label, orden: Number(n.orden ?? 0) });
          }
        }

        if (Array.isArray(n.children) && n.children.length > 0) {
          walk(n.children as any);
        }
      });
    };

    walk(nodes);
    return acc
      .sort((a, b) => (a.orden - b.orden) || a.label.localeCompare(b.label))
      .map((it) => it.label);
  };

  const [menuTagsVersion, setMenuTagsVersion] = useState(0);
  const [isUploadingMenuImage, setIsUploadingMenuImage] = useState(false);
  const [isUploadingEventImage, setIsUploadingEventImage] = useState(false);
  const [showEventGalleryPicker, setShowEventGalleryPicker] = useState(false);
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [menuCategories, setMenuCategories] = useState<Array<BackendAdminMenuCategoryNode>>([]);
  const [isLoadingMenuCategories, setIsLoadingMenuCategories] = useState(false);
  const [newMenuCategory, setNewMenuCategory] = useState('');
  const [newMenuSubcategory, setNewMenuSubcategory] = useState('');
  const [newMenuOrden, setNewMenuOrden] = useState('1');

  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);

  const [menuSaveError, setMenuSaveError] = useState<string | null>(null);
  const [eventSaveError, setEventSaveError] = useState<string | null>(null);

  // --- EVENT MANAGEMENT STATE ---
  const [editEventId, setEditEventId] = useState<string | null>(null);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDateStart, setNewEventDateStart] = useState('');
  const [newEventDateEnd, setNewEventDateEnd] = useState('');
  const [newEventTimezone, setNewEventTimezone] = useState('Europe/Madrid');
  const [newEventDesc, setNewEventDesc] = useState('');
  const [newEventImage, setNewEventImage] = useState('');
  const [newEventLocationName, setNewEventLocationName] = useState('');
  const [newEventIsPublished, setNewEventIsPublished] = useState(true);
  const [newEventCat, setNewEventCat] = useState<EventCategory>('Concerto');
  // Categorías configurables (as carga EventCategoriesAdmin); mentres tanto, as de sempre.
  const [eventCategoryNames, setEventCategoryNames] = useState<string[]>([
    'Exposición', 'Zona dos viños', 'Cata', '[·] de encontro', 'Concerto', 'Arte escénica', 'Humor', 'Palabra dita e escrita',
  ]);

  // Buscador da pestana Reservas (por defecto: as próximas, como sempre).
  const [resQuery, setResQuery] = useState('');
  const [resStatus, setResStatus] = useState('');
  const [resScope, setResScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [resFrom, setResFrom] = useState('');
  const [resTo, setResTo] = useState('');
  const [resLimit, setResLimit] = useState(200);

  const mappedAdminReservations = useMemo<Array<Reservation>>(() => {
    return (adminReservations || []).map((r) => {
      const mappedStatus: Reservation['status'] =
        r.status === 'CONFIRMED' ? 'confirmed' : r.status === 'PENDING' ? 'pending' : 'cancelled';
      return {
        id: r.id,
        date: r.date,
        time: r.time,
        guests: r.partySize,
        name: r.customer?.name || '—',
        email: r.customer?.email || '',
        phone: r.customer?.phone || '',
        observations: r.notes ?? undefined,
        status: mappedStatus,
        createdAt: r.createdAt,
      };
    });
  }, [adminReservations]);

  const reservationsForUi = auth ? mappedAdminReservations : reservations;

  // Stats
  const pendingCount = reservationsForUi.filter((r) => r.status === 'pending').length;
  const confirmedCount = reservationsForUi.filter((r) => r.status === 'confirmed').length;
  const today = new Date().toISOString().split('T')[0];
  const todayReservations = reservationsForUi.filter((r) => r.date === today && r.status === 'confirmed').length;
  const newProposalsCount = proposals.filter((p) => p.status === 'new').length;

  const refreshAdminReservations = async (nextAuth: BasicAuth) => {
    setIsLoadingAdminReservations(true);
    setAdminReservationsMessage('');
    try {
      const searching = activeTab === 'reservations';
      const items = await backendApi.admin.listReservations(
        nextAuth,
        searching ? resLimit : 100,
        0,
        searching
          ? { q: resQuery, status: resStatus, scope: resScope, dateFrom: resFrom, dateTo: resTo, order: resScope === 'upcoming' && !resFrom && !resTo ? 'asc' : 'desc' }
          : undefined
      );
      setAdminReservations(Array.isArray(items) ? items : []);
    } catch {
      setAdminReservations([]);
      setAdminReservationsMessage('Non se puideron cargar as reservas.');
    } finally {
      setIsLoadingAdminReservations(false);
    }
  };

  // Ao cambiar o buscador recárgase (o texto con pequena espera para non lanzar unha petición por tecla).
  useEffect(() => {
    if (!auth || activeTab !== 'reservations') return;
    const timer = window.setTimeout(() => refreshAdminReservations(auth), resQuery ? 350 : 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resQuery, resStatus, resScope, resFrom, resTo, resLimit]);

  const refreshAvailabilityRange = async () => {
    setIsLoadingAvailabilityRange(true);
    setAvailabilityRangeMessage('');
    try {
      const res = await backendApi.getAvailabilityRange(0, 30);
      setAvailabilityRange(res || null);
    } catch {
      setAvailabilityRange(null);
      setAvailabilityRangeMessage('Non se puideron cargar os slots.');
    } finally {
      setIsLoadingAvailabilityRange(false);
    }
  };

  const deleteServiceWindowsByDate = async (dateIso: string) => {
    if (!auth) return;
    const m = /^\d{4}-\d{2}-\d{2}$/.exec(dateIso);
    if (!m) return;
    const [yyyy, mm, dd] = dateIso.split('-');
    const apiDate = `${dd}-${mm}-${yyyy}`;

    const ok = window.confirm(`Eliminar todas as xanelas/slots do día ${dateIso}?`);
    if (!ok) return;

    setIsDeletingServiceWindowsByDate(dateIso);
    setAvailabilityRangeMessage('');
    try {
      await backendApi.admin.deleteServiceWindowsByDate(auth, apiDate);
      setAvailabilityRangeMessage('Xanelas eliminadas correctamente.');
      refreshAvailabilityRange();
    } catch {
      setAvailabilityRangeMessage('Non se puideron eliminar as xanelas.');
    } finally {
      setIsDeletingServiceWindowsByDate(null);
    }
  };

  const [customers, setCustomers] = useState<BackendAdminCustomerItem[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);

  const [projectContactsError, setProjectContactsError] = useState('');
  const [isDeletingProjectContact, setIsDeletingProjectContact] = useState(false);

  const refreshProjectStats = () => {
    if (!auth) return;
    backendApi.admin
      .getProjectContactsStats(auth)
      .then((res) => setProjectContactsStats({ total: Number(res?.total ?? 0), unread: Number(res?.unread ?? 0) }))
      .catch(() => setProjectContactsStats(null));
  };

  const loadProjectContacts = () => {
    if (!auth) return;
    setIsLoadingProjectContacts(true);
    setProjectContactsError('');
    backendApi.admin
      .listProjectContacts(auth, 100, 0)
      .then((res) => setProjectContacts(Array.isArray(res.items) ? res.items : []))
      .catch((e) => {
        setProjectContacts([]);
        setProjectContactsError(apiErrorMessage(e, 'Non se puido cargar a lista de propostas.'));
      })
      .finally(() => setIsLoadingProjectContacts(false));
  };

  const handleDeleteProjectContact = async (id: string) => {
    if (!auth || !window.confirm('Borrar esta proposta? Non se pode desfacer.')) return;
    setIsDeletingProjectContact(true);
    try {
      await backendApi.admin.deleteProjectContact(auth, id);
      setProjectContacts((prev) => prev.filter((x) => x.id !== id));
      setSelectedProjectContact(null);
      refreshProjectStats();
    } catch (e) {
      setProjectContactsError(apiErrorMessage(e, 'Non se puido borrar a proposta.'));
    } finally {
      setIsDeletingProjectContact(false);
    }
  };

  const handleMarkProjectContactUnread = async (id: string) => {
    if (!auth) return;
    try {
      await backendApi.admin.markProjectContactUnread(auth, id);
      setReadProjectContactIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setProjectContacts((prev) => prev.map((x) => (x.id === id ? { ...x, read: false, isRead: false } : x)));
      setSelectedProjectContact(null);
      refreshProjectStats();
    } catch (e) {
      setProjectContactsError(apiErrorMessage(e, 'Non se puido marcar como non lida.'));
    }
  };

  const handleDownloadProjectFile = async (id: string) => {
    if (!auth) return;
    try {
      const { blob, filename } = await backendApi.admin.downloadProjectContactFile(auth, id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      setProjectContactsError(apiErrorMessage(e, 'Non se puido descargar o arquivo.'));
    }
  };

  const projectContactsNewCount = projectContactsStats?.unread ?? 0;

  /** Data/hora lexible (o backend manda UTC sen zona, p. ex. 2026-12-21T09:56:19.196147). */
  const formatLeadDate = (iso: string) => {
    const d = new Date(/[Zz]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z');
    return isNaN(d.getTime()) ? iso : d.toLocaleString('gl-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setNewItemName('');
    setNewItemDesc('');
    setNewItemPrice('');
    setNewItemCategory('');
    setNewItemRegion('');
    setNewItemGlassPrice('');
    setNewItemBottlePrice('');
    setNewItemImage('');
    setNewItemAvailable(true);
    setEditMenuIndex(null);

    setNewEventTitle('');
    setNewEventDateStart('');
    setNewEventDateEnd('');
    setNewEventTimezone('Europe/Madrid');
    setNewEventDesc('');
    setNewEventImage('');
    setNewEventLocationName('');
    setNewEventIsPublished(true);
    setEditEventId(null);

    if (!auth) return;

    refreshProjectStats();

    if (activeTab === 'dashboard' || activeTab === 'reservations') {
      refreshAdminReservations(auth);
    }

    if (activeTab === 'reservations') {
      refreshAvailabilityRange();
    }

    if (activeTab === 'menu') {
      backendApi
        .getMenu()
        .then((menu) => {
          setFoodMenu(
            menu.food.map((i) => ({
              id: i.id,
              category: i.category || 'Outros',
              name: i.name,
              description: i.description || '',
              image: i.imageUrl || undefined,
              price: i.price ?? 0,
              available: i.isActive ?? true,
              tags: i.tags || [],
            }))
          );
          setWineMenu(
            menu.wines.map((i) => ({
              id: i.id,
              category: i.category || 'Outros',
              name: i.name,
              description: i.description || '',
              image: i.imageUrl || undefined,
              price: i.bottlePrice ?? i.glassPrice ?? 0,
              region: i.region ?? null,
              grapes: i.grapes ?? undefined,
              wineType: (i.wineType ?? undefined) as any,
              glassPrice: i.glassPrice ?? null,
              bottlePrice: i.bottlePrice ?? null,
              available: i.isActive ?? true,
            }))
          );
        })
        .catch(() => {
          // ignore
        });

      setIsLoadingMenuCategories(true);
      backendApi.admin
        .listMenuCategories(auth)
        .then((items) => {
          setMenuCategories(items || []);
        })
        .catch(() => {
          setMenuCategories([]);
        })
        .finally(() => {
          setIsLoadingMenuCategories(false);
        });
    }

    if (activeTab === 'events') {
      refreshEvents(auth);
    }

    if (activeTab === 'proposals') {
      loadProjectContacts();
    }

    if (activeTab === 'customers') {
      setIsLoadingCustomers(true);
      backendApi.admin
        .listCustomers(auth, 100, 0)
        .then((items) => {
          setCustomers(Array.isArray(items) ? items : []);
        })
        .catch(() => {
          setCustomers([]);
        })
        .finally(() => {
          setIsLoadingCustomers(false);
        });
    }

    if (activeTab === 'config') {
      setIsLoadingAdminConfig(true);
      backendApi.admin
        .listConfig(auth)
        .then((items) => {
          const next = Array.isArray(items) ? items : [];
          setAdminConfigItems(next);
          setAdminConfigDraft(next.reduce((acc, it) => ({ ...acc, [it.key]: it.value }), {} as Record<string, string>));
        })
        .catch(() => {
          setAdminConfigItems([]);
          setAdminConfigDraft({});
        })
        .finally(() => {
          setIsLoadingAdminConfig(false);
        });
    }
  }, [activeTab, auth]);

  useEffect(() => {
    if (activeTab !== 'menu') return;
    setIsLoadingMenuAvailableCategories(true);
    backendApi
      .getMenuCategories(menuType === 'wine' ? 'adega' : 'cocina')
      .then((items) => {
        const next = Array.isArray(items) ? flattenMenuCategoryNodes(items as any) : [];
        setMenuAvailableCategories(next);
      })
      .catch(() => {
        setMenuAvailableCategories([]);
      })
      .finally(() => {
        setIsLoadingMenuAvailableCategories(false);
      });

    if (!auth) {
      setWineTypeOptions([]);
      setIsLoadingWineTypeOptions(false);
      return;
    }
    setIsLoadingWineTypeOptions(true);
    backendApi.admin
      .listConfig(auth)
      .then((items) => {
        const next = Array.isArray(items) ? items : [];
        const raw = next.find((it) => it.key === 'wine-type')?.value;
        const parsed = String(raw ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        setWineTypeOptions(parsed);
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        setIsLoadingWineTypeOptions(false);
      });
  }, [activeTab, menuType, auth, menuTagsVersion]);

  const handleCreateMenuCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;

    const payload = {
      category: newMenuCategory.trim(),
      subcategory: newMenuSubcategory.trim() ? newMenuSubcategory.trim() : null,
      orden: Number(newMenuOrden || 1),
    };

    try {
      await backendApi.admin.createMenuCategory(auth, payload);
      const items = await backendApi.admin.listMenuCategories(auth);
      setMenuCategories(items || []);
      setNewMenuCategory('');
      setNewMenuSubcategory('');
      setNewMenuOrden('1');
    } catch {
      // ignore
    }
  };

  const handleDeleteMenuCategoryNode = async (id?: number | string) => {
    if (!auth) return;
    if (!id) return;
    try {
      await backendApi.admin.deleteMenuCategory(auth, id);
      setIsLoadingMenuCategories(true);
      const items = await backendApi.admin.listMenuCategories(auth);
      setMenuCategories(items || []);
    } catch {
      // ignore
    } finally {
      setIsLoadingMenuCategories(false);
    }
  };

  const getMenuCategoryNodeId = (node: unknown): number | string | undefined => {
    if (!node || typeof node !== 'object') return undefined;
    const anyNode = node as any;
    const raw = anyNode.id ?? anyNode.categoryId ?? anyNode.menuCategoryId ?? anyNode.category_id ?? anyNode.menu_category_id;
    if (raw === null || raw === undefined) return undefined;
    if (typeof raw === 'number') return raw;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    return undefined;
  };

  // Restaurar a sesión (cookie HttpOnly) ao volver ao CRM desde a web.
  useEffect(() => {
    let cancelled = false;
    backendApi.session
      .check()
      .then((res) => {
        if (cancelled || !res?.authenticated) return;
        setAuth(SESSION_AUTH);
        setIsAuthenticated(true);
        refreshAdminReservations(SESSION_AUTH);
      })
      .catch(() => {
        // sen sesión: amosar o formulario
      })
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Estado do modo mantemento para a cabeceira do panel.
  useEffect(() => {
    if (!auth) return;
    backendApi.admin
      .listConfig(auth)
      .then((items) => {
        const list = Array.isArray(items) ? items : [];
        setSiteMaintenance(isTruthyConfig(list.find((it) => it.key === MAINTENANCE_KEY)?.value));
        setMaintenanceMessageDraft(list.find((it) => it.key === MAINTENANCE_MESSAGE_KEY)?.value ?? '');
      })
      .catch(() => setSiteMaintenance(null));
  }, [auth]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    const nextAuth: BasicAuth = { username, password };
    try {
      setIsLoggingIn(true);
      // Valida as credenciais e fixa a cookie de sesión (permite ver a web en mantemento).
      try {
        await backendApi.session.login(nextAuth);
      } catch (err) {
        // Backend sen o endpoint de sesión (versión anterior): validar con Basic Auth coma antes.
        if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
          await backendApi.admin.listConfig(nextAuth);
        } else {
          throw err;
        }
      }
      setAuth(nextAuth);
      setIsAuthenticated(true);
      setError('');
      setPassword('');
      refreshAdminReservations(nextAuth);
      onSessionChange?.(true);
    } catch (err) {
      setAuth(null);
      setIsAuthenticated(false);
      setError(
        err instanceof ApiError && err.status === 429
          ? 'Demasiados intentos fallidos. Agarda uns minutos e téntao de novo.'
          : err instanceof ApiError && err.status === 401
          ? 'Credenciais incorrectas'
          : 'Non se puido conectar co servidor. Téntao de novo.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await backendApi.session.logout();
    } catch {
      // ignorar
    }
    setAuth(null);
    setIsAuthenticated(false);
    setUsername('');
    setPassword('');
    onSessionChange?.(false);
  };

  const saveConfigValue = async (key: string, value: string) => {
    if (!auth) return;
    await backendApi.admin.setConfig(auth, key, value);
    const items = await backendApi.admin.listConfig(auth);
    const next = Array.isArray(items) ? items : [];
    setAdminConfigItems(next);
    setAdminConfigDraft(next.reduce((acc, x) => ({ ...acc, [x.key]: x.value }), {} as Record<string, string>));
    setSiteMaintenance(isTruthyConfig(next.find((it) => it.key === MAINTENANCE_KEY)?.value));
  };

  const toggleFlag = async (key: string, nextValue: boolean) => {
    if (isTogglingFlag) return;
    setFlagError('');
    setIsTogglingFlag(key);
    try {
      if (key === MAINTENANCE_KEY) {
        await saveConfigValue(MAINTENANCE_MESSAGE_KEY, maintenanceMessageDraft.trim());
      }
      await saveConfigValue(key, nextValue ? 'true' : 'false');
      onSessionChange?.(true);
    } catch {
      setFlagError('Non se puido gardar o cambio. Téntao de novo.');
    } finally {
      setIsTogglingFlag(null);
    }
  };

  const handleMenuImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !auth) return;
    setIsUploadingMenuImage(true);
    setMenuSaveError('');
    try {
      // Sóbese como ficheiro (non base64): o servidor garda a imaxe e devolve a súa URL interna.
      const { blob, filename } = await prepareImageForUpload(file);
      const uploaded = await backendApi.admin.uploadMenuImage(auth, blob, filename);
      setNewItemImage(uploaded.url);
    } catch (err) {
      setMenuSaveError(apiErrorMessage(err, 'Non se puido subir a imaxe.'));
    } finally {
      setIsUploadingMenuImage(false);
      input.value = '';
    }
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!auth || isUploadingMenuImage) return;

      const editList = menuType === 'food' ? foodMenu : wineMenu;
      const editItem = editMenuIndex !== null ? editList[editMenuIndex] : null;

      const basePrice =
        menuType === 'wine'
          ? Number(newItemBottlePrice || newItemGlassPrice || 0)
          : parseFloat(newItemPrice);

      const newItem: MenuItem = {
          name: newItemName,
          description: newItemDesc,
          price: basePrice,
          category: newItemCategory,
          tags: [],
          available: newItemAvailable,
          image: newItemImage || undefined,
          region: menuType === 'wine' ? (newItemRegion.trim() ? newItemRegion.trim() : null) : undefined,
          wineType: menuType === 'wine' ? ((newItemWineType.trim() ? newItemWineType.trim() : undefined) as any) : undefined,
          grapes: menuType === 'wine' ? (newItemGrapes.trim() ? newItemGrapes.trim() : undefined) : undefined,
          glassPrice: menuType === 'wine' ? (newItemGlassPrice.trim() ? Number(newItemGlassPrice) : null) : undefined,
          bottlePrice: menuType === 'wine' ? (newItemBottlePrice.trim() ? Number(newItemBottlePrice) : null) : undefined,
      };

      try {
        if (editItem?.id) {
          if (menuType === 'food') {
            await backendApi.admin.updateMenuItem(auth, editItem.id, {
              name: newItem.name,
              description: newItem.description,
              category: newItem.category,
              price: newItem.price,
              imageUrl: newItemImage || null,
              isActive: newItemAvailable,
            });
          } else {
            await backendApi.admin.updateMenuItem(auth, editItem.id, {
              name: newItem.name,
              description: newItem.description,
              category: newItem.category,
              region: newItem.region ?? null,
              wineType: (newItem as any).wineType ?? null,
              grapes: (newItem as any).grapes ?? null,
              glassPrice: newItem.glassPrice ?? null,
              bottlePrice: newItem.bottlePrice ?? null,
              imageUrl: newItemImage || null,
              isActive: newItemAvailable,
            });
          }
        } else {
          if (menuType === 'food') {
            await backendApi.admin.createFood(auth, {
              name: newItem.name,
              description: newItem.description,
              category: newItem.category,
              price: newItem.price,
              imageUrl: newItemImage || undefined,
              isActive: newItemAvailable,
            });
          } else {
            await backendApi.admin.createWine(auth, {
              name: newItem.name,
              description: newItem.description,
              category: newItem.category,
              region: newItem.region ?? null,
              wineType: (newItem as any).wineType ?? null,
              grapes: (newItem as any).grapes ?? null,
              glassPrice: newItem.glassPrice ?? null,
              bottlePrice: newItem.bottlePrice ?? null,
              imageUrl: newItemImage || undefined,
              isActive: newItemAvailable,
            });
          }
        }

        const menu = await backendApi.getMenu();
        setFoodMenu(
          menu.food.map((i) => ({
            id: i.id,
            category: i.category || 'Outros',
            name: i.name,
            description: i.description || '',
            image: i.imageUrl || undefined,
            price: i.price ?? 0,
            available: i.isActive ?? true,
            tags: i.tags || [],
          }))
        );
        setWineMenu(
          menu.wines.map((i) => ({
            id: i.id,
            category: i.category || 'Outros',
            name: i.name,
            description: i.description || '',
            image: i.imageUrl || undefined,
            price: i.bottlePrice ?? i.glassPrice ?? 0,
            region: i.region ?? null,
            grapes: i.grapes ?? undefined,
            wineType: (i.wineType ?? undefined) as any,
            glassPrice: i.glassPrice ?? null,
            bottlePrice: i.bottlePrice ?? null,
            available: i.isActive ?? true,
          }))
        );

        setMenuSaveError(null);
        resetMenuForm();
      } catch {
        setMenuSaveError('Non se puido gardar o elemento do menú. Inténtao de novo.');
      }
  };

  const handleToggleAvailability = (index: number) => {
      if (menuType === 'food') {
          const updated = [...foodMenu];
          updated[index].available = !updated[index].available;
          setFoodMenu(updated);
      } else {
          const updated = [...wineMenu];
          updated[index].available = !updated[index].available;
          setWineMenu(updated);
      }
  };

  const handleEditMenuItem = (index: number) => {
      const list = menuType === 'food' ? foodMenu : wineMenu;
      const item = list[index];
      setNewItemName(item.name);
      setNewItemDesc(item.description);
      if (menuType === 'wine') {
        setNewItemPrice(String(item.bottlePrice ?? item.glassPrice ?? item.price));
      } else {
        setNewItemPrice(item.price.toString());
      }
      setNewItemCategory(item.category);
      setNewItemImage(item.image || '');
      setNewItemAvailable(item.available);
      setNewItemRegion(String(item.region ?? ''));
      setNewItemWineType(String((item as any).wineType ?? ''));
      setNewItemGrapes(String((item as any).grapes ?? ''));
      setNewItemGlassPrice(item.glassPrice === null || item.glassPrice === undefined ? '' : String(item.glassPrice));
      setNewItemBottlePrice(item.bottlePrice === null || item.bottlePrice === undefined ? '' : String(item.bottlePrice));
      setEditMenuIndex(index);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteMenuItem = (index: number) => {
      if(menuType === 'food') {
          setFoodMenu(foodMenu.filter((_, i) => i !== index));
      } else {
          setWineMenu(wineMenu.filter((_, i) => i !== index));
      }
      if (editMenuIndex === index) resetMenuForm();
  };

  const handleDeleteMenuItemFromBackend = async (index: number) => {
    if (!auth) return;
    const list = menuType === 'food' ? foodMenu : wineMenu;
    const item = list[index];
    if (!item) return;

    if (!item.id) {
      handleDeleteMenuItem(index);
      return;
    }

    try {
      await backendApi.admin.deleteMenuItem(auth, item.id);
      const menu = await backendApi.getMenu();
      setFoodMenu(
        menu.food.map((i) => ({
          id: i.id,
          category: i.category || 'Outros',
          name: i.name,
          description: i.description || '',
          image: i.imageUrl || undefined,
          price: i.price ?? 0,
          available: i.isActive ?? true,
          tags: i.tags || [],
        }))
      );
      setWineMenu(
        menu.wines.map((i) => ({
          id: i.id,
          category: i.category || 'Outros',
          name: i.name,
          description: i.description || '',
          image: i.imageUrl || undefined,
          price: i.bottlePrice ?? i.glassPrice ?? 0,
          region: i.region ?? null,
          grapes: i.grapes ?? undefined,
          wineType: (i.wineType ?? undefined) as any,
          glassPrice: i.glassPrice ?? null,
          bottlePrice: i.bottlePrice ?? null,
          available: i.isActive ?? true,
        }))
      );
      if (editMenuIndex === index) resetMenuForm();
    } catch {
      // ignore
    }
  };

  const resetMenuForm = () => {
      setNewItemName(''); setNewItemDesc(''); setNewItemPrice(''); setNewItemCategory('');
      setNewItemRegion(''); setNewItemWineType(''); setNewItemGrapes(''); setNewItemGlassPrice(''); setNewItemBottlePrice('');
      setNewItemImage(''); setNewItemAvailable(true);
      setEditMenuIndex(null);
  };

  const handleEventImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !auth) return;
    setIsUploadingEventImage(true);
    setEventSaveError(null);
    try {
      // Sóbese como ficheiro (non base64): o servidor garda a imaxe e devolve a súa URL interna.
      const { blob, filename } = await prepareImageForUpload(file);
      const uploaded = await backendApi.admin.uploadMenuImage(auth, blob, filename);
      setNewEventImage(uploaded.url);
    } catch (err) {
      setEventSaveError(apiErrorMessage(err, 'Non se puido subir a imaxe.'));
    } finally {
      setIsUploadingEventImage(false);
      input.value = '';
    }
  };

  const refreshEvents = async (authCtx: BasicAuth) => {
    try {
      const items = await backendApi.admin.listEvents(authCtx);
      const mapped = items
          .map((it) => {
            let tz = it.timezone || 'Europe/Madrid';
            if (!/^[A-Za-z]+\/[A-Za-z_]+$/.test(tz)) {
              tz = 'Europe/Madrid';
            }
            const dt = it.dateStart ? new Date(/[Zz+\-]\d{0,4}:?\d{0,2}$/.test(it.dateStart) ? it.dateStart : it.dateStart + 'Z') : null;
            const date = dt ? dt.toLocaleDateString('gl-ES', { day: '2-digit', month: 'short', timeZone: tz }).toUpperCase() : '';
            const time = dt ? dt.toLocaleTimeString('gl-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '';
            return {
              id: it.id,
              title: it.title,
              date,
              time,
              description: it.description,
              image: it.imageUrl || `/api/v1/events/${it.id}/image`,
              category: (it.category as any) as EventItem['category'],
              dateStart: it.dateStart,
              dateEnd: it.dateEnd ?? null,
              timezone: it.timezone,
              locationName: it.locationName ?? null,
              isPublished: it.isPublished,
              imageUrl: it.imageUrl || '',
            };
          });
      setAdminEvents(mapped);
      setEvents(mapped);
      console.log('adminEvents state after set:', adminEvents.length);
    } catch (err) {
      console.error('Error in refreshEvents:', err);
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || isUploadingEventImage) return;

    const tz = 'Europe/Madrid';
    const localToUtcIso = (dtLocal: string): string => {
      const asUtc = new Date(dtLocal + 'Z');
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).formatToParts(asUtc);
      const g = (t: string) => parts.find((p) => p.type === t)?.value || '00';
      const tzAsUtc = new Date(`${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}:${g('second')}Z`);
      return new Date(asUtc.getTime() - (tzAsUtc.getTime() - asUtc.getTime())).toISOString();
    };

    const payload = {
      title: newEventTitle,
      dateStart: localToUtcIso(newEventDateStart),
      dateEnd: newEventDateEnd ? localToUtcIso(newEventDateEnd) : null,
      timezone: tz,
      description: newEventDesc,
      category: newEventCat,
      imageUrl: newEventImage || '',
      locationName: newEventLocationName || null,
      isPublished: newEventIsPublished,
    };

    try {
      if (editEventId !== null) {
        await backendApi.admin.updateEvent(auth, editEventId, payload);
      } else {
        await backendApi.admin.createEvent(auth, payload);
      }

      await refreshEvents(auth);
      setEventSaveError(null);
      resetEventForm();
    } catch {
      setEventSaveError('Non se puido gardar o evento. Inténtao de novo.');
    }
  };

  const utcToLocalInput = (iso: string | undefined | null, tz: string): string => {
      if (!iso) return '';
      const d = new Date(/[Zz+\-]\d{0,4}:?\d{0,2}$/.test(iso) ? iso : iso + 'Z');
      if (isNaN(d.getTime())) return '';
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(d);
      const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
      return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
  };

  const handleEditEvent = (event: EventItem) => {
      const tz = event.timezone || 'Europe/Madrid';
      setNewEventTitle(event.title);
      setNewEventDesc(event.description);
      setNewEventCat(event.category);
      setNewEventImage(event.imageUrl || '');
      setNewEventDateStart(utcToLocalInput(event.dateStart, tz));
      setNewEventDateEnd(utcToLocalInput(event.dateEnd, tz));
      setNewEventTimezone(tz);
      setNewEventLocationName(event.locationName || '');
      setNewEventIsPublished(event.isPublished ?? true);
      setEditEventId(event.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteEvent = async (id: string) => {
    if (!auth) return;
    try {
      await backendApi.admin.deleteEvent(auth, id);
      await refreshEvents(auth);
      if (editEventId === id) resetEventForm();
    } catch {
      // ignore
    }
  };

  const handleTogglePublish = async (eventId: string, nextPublished: boolean) => {
    if (!auth) return;
    try {
      if (nextPublished) {
        await backendApi.admin.publishEvent(auth, eventId);
      } else {
        await backendApi.admin.unpublishEvent(auth, eventId);
      }
      await refreshEvents(auth);
    } catch {
      // ignore
    }
  };

  const resetEventForm = () => {
      setNewEventTitle('');
      setNewEventDateStart('');
      setNewEventDateEnd('');
      setNewEventTimezone('Europe/Madrid');
      setNewEventDesc('');
      setNewEventImage('');
      setNewEventLocationName('');
      setNewEventIsPublished(true);
      setEditEventId(null);
  };

  const getTypeColor = (type?: string) => {
    switch (type) {
      case 'Blanco': return COLORS.mossGreen;
      case 'Tinto': return COLORS.tinto;
      case 'Doce': return COLORS.doce;
      case 'Espumoso': return COLORS.espumoso;
      default: return '#000000';
    }
  };

  const handleMarkProposalRead = (id: string) => {
    setProposals(prev => prev.map(p => p.id === id ? { ...p, status: 'read' } : p));
  };

  const handleDeleteProposal = (id: string) => {
    setProposals(prev => prev.filter(p => p.id !== id));
  };

  const renderDashboard = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-2">Reservas Hoxe</div>
        <div className="text-3xl font-bold text-black">{todayReservations}</div>
      </div>
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-2">Pendentes</div>
        <div className="text-3xl font-bold text-orange-600">{pendingCount}</div>
      </div>
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-2">Novas Propostas</div>
        <div className="text-3xl font-bold text-blue-600">{projectContactsStats?.unread ?? 0}</div>
      </div>
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-2">Propostas Totais</div>
        <div className="text-3xl font-bold text-green-600">{projectContactsStats?.total ?? 0}</div>
      </div>
    </div>
  );

  const renderMenuManagement = () => (
      <div>
          {auth && showGalleryPicker && (
            <GalleryPicker
              auth={auth}
              onClose={() => setShowGalleryPicker(false)}
              onPick={(photo) => {
                setNewItemImage(photo.url);
                setShowGalleryPicker(false);
              }}
            />
          )}
          {auth && (
            <div className="mb-8 space-y-4">
              <MenuTagsAdmin auth={auth} group="food" onChanged={() => setMenuTagsVersion((v) => v + 1)} />
              <MenuTagsAdmin auth={auth} group="wine" onChanged={() => setMenuTagsVersion((v) => v + 1)} />
            </div>
          )}

          <div className="flex gap-4 mb-6">
              <button onClick={() => { setMenuType('food'); resetMenuForm(); }} className={`px-4 py-2 rounded text-sm font-bold uppercase tracking-wider ${menuType === 'food' ? 'bg-[#4a5d23] text-white' : 'bg-white border text-gray-600'}`}>Cociña</button>
              <button onClick={() => { setMenuType('wine'); resetMenuForm(); }} className={`px-4 py-2 rounded text-sm font-bold uppercase tracking-wider ${menuType === 'wine' ? 'bg-[#4a5d23] text-white' : 'bg-white border text-gray-600'}`}>Adega</button>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8 border-l-4" style={{ borderLeftColor: editMenuIndex !== null ? '#3b82f6' : COLORS.mossGreen }}>
              <h3 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-4">
                  {editMenuIndex !== null ? `Editando: ${menuType === 'food' ? foodMenu[editMenuIndex]?.name : wineMenu[editMenuIndex]?.name}` : `Engadir Novo ${menuType === 'food' ? 'Prato' : 'Viño'}`}
              </h3>
              {menuSaveError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded mb-4 flex items-center justify-between">
                  <span>{menuSaveError}</span>
                  <button type="button" onClick={() => setMenuSaveError(null)} className="text-red-500 font-bold text-xs uppercase">✕</button>
                </div>
              )}
              <form onSubmit={handleSaveMenuItem} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <input type="text" placeholder="Nome" required value={newItemName} onChange={e => setNewItemName(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  
                  <select
                    required
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="border p-2 rounded text-sm w-full text-black"
                    disabled={isLoadingMenuAvailableCategories}
                  >
                    <option value="">
                      {isLoadingMenuAvailableCategories
                        ? 'Cargando categorías...'
                        : menuType === 'wine'
                          ? 'Selecciona categoría'
                          : 'Selecciona categoría'}
                    </option>
                    {newItemCategory && !menuAvailableCategories.includes(newItemCategory) ? (
                      <option value={newItemCategory}>{newItemCategory}</option>
                    ) : null}
                    {menuAvailableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  {menuType === 'wine' ? (
                    <select
                      value={newItemWineType}
                      onChange={(e) => setNewItemWineType(e.target.value)}
                      className="border p-2 rounded text-sm w-full text-black"
                      disabled={isLoadingWineTypeOptions || wineTypeOptions.length === 0}
                    >
                      <option value="">
                        {isLoadingWineTypeOptions
                          ? 'Cargando tipos...'
                          : wineTypeOptions.length === 0
                            ? 'Sen tipos configurados'
                            : 'Tipo (opcional)'}
                      </option>
                      {wineTypeOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {menuType === 'wine' ? (
                    <input
                      type="text"
                      placeholder="Uvas (opcional)"
                      value={newItemGrapes}
                      onChange={(e) => setNewItemGrapes(e.target.value)}
                      className="border p-2 rounded text-sm w-full text-black placeholder-gray-400"
                    />
                  ) : null}

                  {menuType === 'wine' ? (
                    <input
                      type="text"
                      placeholder="Rexión (opcional)"
                      value={newItemRegion}
                      onChange={(e) => setNewItemRegion(e.target.value)}
                      className="border p-2 rounded text-sm w-full text-black placeholder-gray-400"
                    />
                  ) : null}

                  <input type="text" placeholder="Descrición / Notas" required value={newItemDesc} onChange={e => setNewItemDesc(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  {menuType === 'wine' ? (
                    <>
                      <input
                        type="number"
                        placeholder="Prezo Copa (€)"
                        step="0.1"
                        value={newItemGlassPrice}
                        onChange={e => setNewItemGlassPrice(e.target.value)}
                        className="border p-2 rounded text-sm w-full text-black placeholder-gray-400"
                      />
                      <input
                        type="number"
                        placeholder="Prezo Botella (€)"
                        step="0.1"
                        value={newItemBottlePrice}
                        onChange={e => setNewItemBottlePrice(e.target.value)}
                        className="border p-2 rounded text-sm w-full text-black placeholder-gray-400"
                      />
                    </>
                  ) : (
                    <input type="number" placeholder="Prezo (€)" step="0.1" required value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  )}
                  
                  {/* Image Upload for Menu Item */}
                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-[10px] uppercase font-bold text-gray-400">Foto do Prato/Botella</label>
                    <div className="flex flex-wrap gap-2">
                      {/* No móbil, "capture" abre directamente a cámara traseira */}
                      <label className="cursor-pointer rounded border border-[#4a5d23] px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white transition-colors">
                        📷 Sacar foto
                        <input type="file" accept="image/*" capture="environment" onChange={handleMenuImageUpload} className="hidden" data-testid="menu-image-camera" />
                      </label>
                      <button type="button" onClick={() => setShowGalleryPicker(true)} className="rounded border border-[#4a5d23] px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white transition-colors" data-testid="menu-image-gallery">
                        🖼 Elixir da galería
                      </button>
                      <label className="cursor-pointer rounded border border-gray-300 px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-gray-600 hover:border-black transition-colors">
                        Subir ficheiro
                        <input type="file" accept="image/*" onChange={handleMenuImageUpload} className="hidden" data-testid="menu-image-file" />
                      </label>
                    </div>
                    {isUploadingMenuImage && <div className="text-[10px] uppercase font-bold text-gray-400 mt-1">Subindo imaxe...</div>}
                    {newItemImage && (
                      <div className="mt-2 flex items-center gap-2">
                        <img src={newItemImage} alt="Preview" className="w-10 h-10 object-cover rounded border" />
                        <button type="button" onClick={() => setNewItemImage('')} className="text-[10px] text-red-500 uppercase font-bold">Eliminar foto</button>
                      </div>
                    )}
                  </div>

                  {/* Availability Toggle in Form */}
                  <div className="flex items-center gap-2 p-2">
                    <input 
                        type="checkbox" 
                        id="form-available" 
                        checked={newItemAvailable} 
                        onChange={e => setNewItemAvailable(e.target.checked)}
                        className="w-4 h-4 accent-[#4a5d23]"
                    />
                    <label htmlFor="form-available" className="text-xs font-bold uppercase tracking-wider text-gray-700">En carta (Dispoñible)</label>
                  </div>

                  <div className="md:col-span-4 flex gap-2 pt-2">
                      <button type="submit" className={`flex-1 text-white p-2 rounded text-sm font-bold uppercase ${editMenuIndex !== null ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-900 hover:bg-gray-800'}`}>
                          {editMenuIndex !== null ? 'Actualizar' : 'Engadir'}
                      </button>
                      {editMenuIndex !== null && <button type="button" onClick={resetMenuForm} className="px-4 bg-gray-200 text-gray-700 p-2 rounded text-sm font-bold uppercase hover:bg-gray-300">Cancelar</button>}
                  </div>
              </form>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
                      <tr>
                          <th className="px-6 py-3">Estado</th>
                          <th className="px-6 py-3">Imaxe</th>
                          <th className="px-6 py-3">Nome / Detalle</th>
                          <th className="px-6 py-3">D.O. / Cat</th>
                          <th className="px-6 py-3">Prezo</th>
                          <th className="px-6 py-3 text-right">Acción</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                      {(menuType === 'food' ? foodMenu : wineMenu).map((item, idx) => (
                          <tr key={idx} className={`hover:bg-gray-50 transition-all ${!item.available ? 'bg-gray-50/80 opacity-60' : ''} ${editMenuIndex === idx ? 'bg-blue-50' : ''}`}>
                              <td className="px-6 py-3">
                                <button 
                                  onClick={() => handleToggleAvailability(idx)}
                                  className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${item.available ? 'bg-green-500' : 'bg-gray-300'}`}
                                >
                                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300 ${item.available ? 'left-6' : 'left-1'}`}></div>
                                </button>
                                <div className="text-[8px] uppercase font-bold mt-1 text-center w-10">
                                  {item.available ? 'ON' : 'OFF'}
                                </div>
                              </td>
                              <td className="px-6 py-3">
                                {item.image ? (
                                  <img src={item.image} alt="" className="w-10 h-10 object-cover rounded-sm border" />
                                ) : (
                                  <div className="w-10 h-10 bg-gray-100 rounded-sm border border-dashed flex items-center justify-center text-[10px] text-gray-400">Sen foto</div>
                                )}
                              </td>
                              <td className="px-6 py-3">
                                <div className="font-bold text-black flex items-center gap-2">
                                  {item.name}
                                  {!item.available && (
                                    <span className="bg-red-100 text-red-600 text-[8px] px-1 rounded font-bold uppercase">Esgotado</span>
                                  )}
                                </div>
                                <div className="text-gray-600 text-[11px] mt-0.5">{item.description}</div>
                              </td>
                              <td className="px-6 py-3 text-gray-600 font-medium">{item.category}</td>
                              <td className="px-6 py-3 text-black font-bold">
                                {menuType === 'wine' ? (
                                  <div className="flex flex-col items-end">
                                    {item.glassPrice !== null && item.glassPrice !== undefined && (
                                      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
                                        Copa {Number(item.glassPrice).toFixed(2)}€
                                      </div>
                                    )}
                                    {item.bottlePrice !== null && item.bottlePrice !== undefined && (
                                      <div>{Number(item.bottlePrice).toFixed(2)}€</div>
                                    )}
                                    {(item.glassPrice === null || item.glassPrice === undefined) &&
                                      (item.bottlePrice === null || item.bottlePrice === undefined) && (
                                        <div>{item.price.toFixed(2)}€</div>
                                      )}
                                  </div>
                                ) : (
                                  <>{item.price.toFixed(2)}€</>
                                )}
                              </td>
                              <td className="px-6 py-3 text-right">
                                  <div className="flex justify-end gap-3">
                                    <button onClick={() => handleEditMenuItem(idx)} className="text-blue-600 hover:text-blue-800 text-xs font-bold uppercase">Editar</button>
                                    <button onClick={() => handleDeleteMenuItemFromBackend(idx)} className="text-red-500 hover:text-red-700 text-xs font-bold uppercase">Borrar</button>
                                  </div>
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>

      </div>
  );

  const renderEventManagement = () => (
      <div>
         {auth && (
           <EventCategoriesAdmin
             auth={auth}
             onChanged={(list) => {
               const names = list.map((c) => c.name);
               if (names.length) setEventCategoryNames(names);
               // Se a categoría escollida foi renomeada/borrada, pasar á primeira dispoñible.
               setNewEventCat((cur) => (names.length && !names.includes(cur) && editEventId === null ? names[0] : cur));
             }}
           />
         )}
         <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8 border-l-4" style={{ borderLeftColor: editEventId !== null ? '#3b82f6' : COLORS.mossGreen }}>
              <h3 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-4">{editEventId !== null ? 'Editando Evento' : 'Novo Evento'}</h3>
              {eventSaveError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded mb-4 flex items-center justify-between">
                  <span>{eventSaveError}</span>
                  <button type="button" onClick={() => setEventSaveError(null)} className="text-red-500 font-bold text-xs uppercase">✕</button>
                </div>
              )}
              <form onSubmit={handleSaveEvent} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                  <input type="text" placeholder="Título" required value={newEventTitle} onChange={e => setNewEventTitle(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  <input type="datetime-local" required value={newEventDateStart} onChange={e => setNewEventDateStart(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  <input type="datetime-local" value={newEventDateEnd} onChange={e => setNewEventDateEnd(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  <select value={newEventCat} onChange={e => setNewEventCat(e.target.value as any)} className="border p-2 rounded text-sm w-full text-black">
                      {/* Se o evento ten unha categoría que xa non está na lista, mantense visible para non perdela ao gardar */}
                      {newEventCat && !eventCategoryNames.includes(newEventCat) && <option value={newEventCat}>{newEventCat}</option>}
                      {eventCategoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  <input type="text" placeholder="Localización (opcional)" value={newEventLocationName} onChange={e => setNewEventLocationName(e.target.value)} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400" />
                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-[10px] uppercase font-bold text-gray-400">Cargar Imaxe</label>
                    {auth && showEventGalleryPicker && (
                      <GalleryPicker
                        auth={auth}
                        onClose={() => setShowEventGalleryPicker(false)}
                        onPick={(photo) => {
                          setNewEventImage(photo.url);
                          setShowEventGalleryPicker(false);
                        }}
                      />
                    )}
                    <button type="button" onClick={() => setShowEventGalleryPicker(true)} className="self-start rounded border border-[#4a5d23] px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white transition-colors" data-testid="event-image-gallery">
                      Elixir da galería
                    </button>
                    <input type="file" accept="image/*" data-testid="event-image-file" onChange={handleEventImageUpload} className="border p-1.5 rounded text-xs w-full text-black file:mr-4 file:py-1 file:px-2 file:rounded-sm file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-gray-200 file:text-gray-700 hover:file:bg-gray-300" />
                    {isUploadingEventImage && <div className="text-[10px] uppercase font-bold text-gray-400">Subindo imaxe...</div>}
                    {newEventImage && <div className="mt-2 flex items-center gap-2"><img src={newEventImage} alt="Preview" className="w-10 h-10 object-cover rounded border" /><button type="button" onClick={() => setNewEventImage('')} className="text-[10px] text-red-500 uppercase font-bold">Quitar</button></div>}
                  </div>
                  <div className="flex items-center gap-2 p-2">
                    <input
                        type="checkbox"
                        id="form-published"
                        checked={newEventIsPublished}
                        onChange={e => setNewEventIsPublished(e.target.checked)}
                        className="w-4 h-4 accent-[#4a5d23]"
                    />
                    <label htmlFor="form-published" className="text-xs font-bold uppercase tracking-wider text-gray-700">Publicado</label>
                  </div>
                  <textarea placeholder="Descrición" required value={newEventDesc} onChange={e => setNewEventDesc(e.target.value)} rows={4} className="border p-2 rounded text-sm w-full text-black placeholder-gray-400 md:col-span-2 lg:col-span-3 resize-vertical" />
                  <div className="md:col-span-2 lg:col-span-3 flex gap-2 pt-4">
                    <button type="submit" className={`flex-1 text-white p-2 rounded text-sm font-bold uppercase ${editEventId !== null ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-900 hover:bg-gray-800'}`}>{editEventId !== null ? 'Actualizar Evento' : 'Publicar Evento'}</button>
                    {editEventId !== null && <button type="button" onClick={resetEventForm} className="px-4 bg-gray-200 text-gray-700 p-2 rounded text-sm font-bold uppercase hover:bg-gray-300">Cancelar</button>}
                  </div>
              </form>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
                      <tr><th className="px-6 py-3">Estado</th><th className="px-6 py-3">Miniatura</th><th className="px-6 py-3">Evento</th><th className="px-6 py-3">Data/Hora</th><th className="px-6 py-3">Tipo</th><th className="px-6 py-3 text-right">Acción</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                      {adminEvents.map((event) => (
                          <tr key={event.id} className={`hover:bg-gray-50 ${editEventId === event.id ? 'bg-blue-50' : ''} ${!event.isPublished ? 'opacity-60 bg-gray-50/80' : ''}`}>
                            <td className="px-6 py-3">
                              <div className="flex flex-col items-center gap-1">
                                <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${event.isPublished ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                  {event.isPublished ? 'Publicado' : 'Borrador'}
                                </span>
                                {event.isPublished ? (
                                  <button
                                    onClick={() => handleTogglePublish(event.id, false)}
                                    className="text-[10px] font-bold uppercase text-gray-500 hover:text-gray-800"
                                  >
                                    Ocultar
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleTogglePublish(event.id, true)}
                                    className="text-[10px] font-bold uppercase text-green-700 hover:text-green-900"
                                  >
                                    Publicar
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-3"><img src={event.image} alt="" className="w-12 h-12 object-cover rounded-sm grayscale" /></td>
                            <td className="px-6 py-3 font-medium text-black">
                              <div className="flex items-center gap-2">
                                {event.title}
                                {!event.isPublished && <span className="bg-yellow-100 text-yellow-700 text-[8px] px-1 rounded font-bold uppercase">Non publicado</span>}
                              </div>
                            </td>
                            <td className="px-6 py-3 text-gray-500">{event.date} - {event.time}</td>
                            <td className="px-6 py-3"><span className="bg-black text-white text-[10px] px-2 py-1 uppercase">{event.category}</span></td>
                            <td className="px-6 py-3 text-right"><div className="flex justify-end gap-3"><button onClick={() => handleEditEvent(event)} className="text-blue-600 hover:text-blue-800 text-xs font-bold uppercase">Editar</button><button onClick={() => handleDeleteEvent(event.id)} className="text-red-500 hover:text-red-700 text-xs font-bold uppercase">Borrar</button></div></td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      </div>
  );

  const renderProposalsManagement = () => (
      <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
        {projectContactsError && (
          <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-6 py-3 text-sm text-red-700" role="alert">
            <span>{projectContactsError}</span>
            <button type="button" onClick={loadProjectContacts} className="text-xs font-bold uppercase tracking-widest underline">Reintentar</button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
              <tr>
                <th className="px-6 py-4">Data</th>
                <th className="px-6 py-4">Nome / Contacto</th>
                <th className="px-6 py-4">Asunto</th>
                <th className="px-6 py-4">Mensaxe</th>
                <th className="px-6 py-4">Fonte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {projectContacts
                .slice()
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .map((lead) => (
                  (() => {
                    const backendIsRead = Boolean((lead as any).isRead ?? (lead as any).read ?? false);
                    const isUnread = !backendIsRead && !readProjectContactIds[lead.id];
                    return (
                  <tr
                    key={lead.id}
                    className={`hover:bg-gray-50 cursor-pointer ${isUnread ? 'bg-blue-50/30' : ''}`}
                    onClick={async () => {
                      setSelectedProjectContact(lead);
                      if (!auth) return;
                      if (readProjectContactIds[lead.id]) return;
                      try {
                        await backendApi.admin.markProjectContactRead(auth, lead.id);
                        setReadProjectContactIds((prev) => ({ ...prev, [lead.id]: true }));
                        setProjectContacts((prev) => prev.map((x) => (x.id === lead.id ? { ...x, read: true, isRead: true } : x)));
                        const stats = await backendApi.admin.getProjectContactsStats(auth);
                        setProjectContactsStats({
                          total: Number(stats?.total ?? 0),
                          unread: Number(stats?.unread ?? 0),
                        });
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    <td className="px-6 py-4 text-gray-500 whitespace-nowrap">{formatLeadDate(lead.createdAt)}</td>
                    <td className="px-6 py-4">
                      <div className={`${isUnread ? 'font-black' : 'font-bold'} text-black flex items-center gap-3`}>
                        <span>{lead.name}</span>
                        {isUnread && (
                          <span className="text-[10px] font-bold uppercase tracking-widest bg-blue-600 text-white px-2 py-1 rounded-full">
                            Non lida
                          </span>
                        )}
                      </div>
                      <div className="text-gray-500 text-xs">{lead.email}</div>
                      {lead.phone && <div className="text-gray-500 text-xs">{lead.phone}</div>}
                      {lead.company && <div className="text-gray-400 text-xs italic">{lead.company}</div>}
                    </td>
                    <td className={`px-6 py-4 text-black ${isUnread ? 'font-black' : 'font-medium'}`}>{lead.subject}</td>
                    <td className="px-6 py-4 max-w-md">
                      <div className="text-xs text-gray-700 whitespace-pre-wrap line-clamp-4">{lead.message}</div>
                    </td>
                    <td className="px-6 py-4 text-gray-500 text-xs uppercase tracking-widest">{lead.source || '—'}</td>
                  </tr>
                    );
                  })()
                ))}

              {isLoadingProjectContacts && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400 italic">
                    Cargando propostas...
                  </td>
                </tr>
              )}

              {!isLoadingProjectContacts && projectContacts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400 italic">
                    Non hai propostas recibidas aínda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {selectedProjectContact && createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-300"
            onClick={() => setSelectedProjectContact(null)}
          >
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm"></div>
            <div
              className="relative bg-white max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-2xl rounded-sm" data-testid="proposal-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedProjectContact(null)}
                className="sticky top-4 float-right mr-4 mt-4 z-10 bg-black text-white p-2 hover:bg-[#4a5d23] transition-colors rounded-full"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="p-8 md:p-12 text-black">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-8 border-b border-gray-100 pb-6">
                  <div>
                    <div className="text-[#4a5d23] font-bold text-xs uppercase tracking-[0.3em] mb-2">Proposta</div>
                    <h3 className="text-3xl md:text-4xl font-black uppercase tracking-tighter leading-tight">{selectedProjectContact.subject}</h3>
                    <div className="text-gray-400 text-xs uppercase tracking-widest mt-3">{formatLeadDate(selectedProjectContact.createdAt)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs uppercase tracking-widest text-gray-400">Fonte</div>
                    <div className="text-sm font-bold text-black uppercase tracking-widest">{selectedProjectContact.source || '—'}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-1">
                    <div className="text-xs uppercase tracking-widest text-gray-400 font-bold mb-3">Contacto</div>
                    <div className="space-y-2">
                      <div className="font-bold text-black">{selectedProjectContact.name}</div>
                      <div className="text-sm text-gray-600 break-words">{selectedProjectContact.email}</div>
                      {selectedProjectContact.phone && <div className="text-sm text-gray-600">{selectedProjectContact.phone}</div>}
                      {selectedProjectContact.company && <div className="text-sm text-gray-500 italic">{selectedProjectContact.company}</div>}
                      {selectedProjectContact.consent !== undefined && (
                        <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold pt-3">
                          Consentimento: {selectedProjectContact.consent ? 'Si' : 'Non'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="text-xs uppercase tracking-widest text-gray-400 font-bold mb-3">Mensaxe</div>
                    <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed bg-gray-50 border border-gray-100 p-6 rounded-sm max-h-[60vh] overflow-auto">
                      {((selectedProjectContact as any).proposalDescription || (selectedProjectContact as any).proposalBio || (selectedProjectContact as any).proposalSocials) ? (
                        <div className="space-y-6">
                          {(selectedProjectContact as any).proposalTitle && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Título</div>
                              <div className="text-sm text-gray-900 font-bold">{(selectedProjectContact as any).proposalTitle}</div>
                            </div>
                          )}
                          {(selectedProjectContact as any).proposalDiscipline && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Disciplina</div>
                              <div className="text-sm text-gray-800">{(selectedProjectContact as any).proposalDiscipline}</div>
                            </div>
                          )}
                          {(selectedProjectContact as any).proposalDescription && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Descrición</div>
                              <div className="text-sm text-gray-800 whitespace-pre-wrap">{(selectedProjectContact as any).proposalDescription}</div>
                            </div>
                          )}
                          {(selectedProjectContact as any).proposalBio && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Bio</div>
                              <div className="text-sm text-gray-800 whitespace-pre-wrap">{(selectedProjectContact as any).proposalBio}</div>
                            </div>
                          )}
                          {(selectedProjectContact as any).proposalSocials && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Redes / Links</div>
                              <div className="text-sm text-gray-800 whitespace-pre-wrap break-words">{(selectedProjectContact as any).proposalSocials}</div>
                            </div>
                          )}
                          {(selectedProjectContact as any).proposalHasFile !== undefined && (selectedProjectContact as any).proposalHasFile !== null && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Portfolio (PDF)</div>
                              <div className="text-sm text-gray-800 font-bold">
                                {(selectedProjectContact as any).proposalHasFile ? 'Si' : 'Non'}
                              </div>
                            </div>
                          )}

                          {(selectedProjectContact as any).proposalHasFile && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-2">Arquivo adxunto</div>
                              <button
                                type="button"
                                onClick={() => handleDownloadProjectFile(selectedProjectContact.id)}
                                data-testid="proposal-download"
                                className="inline-block text-xs font-bold uppercase tracking-widest bg-black text-white px-4 py-2 hover:bg-[#4a5d23] transition-colors"
                              >
                                Descargar arquivo
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        selectedProjectContact.message
                      )}
                    </div>
                  </div>
                </div>
                <div className="mt-10 flex items-center justify-between gap-4 border-t border-gray-100 pt-6">
                  <button
                    type="button"
                    onClick={() => handleMarkProjectContactUnread(selectedProjectContact.id)}
                    data-testid="proposal-unread"
                    className="text-xs font-bold uppercase tracking-widest text-[#4a5d23] hover:text-[#2f3c15]"
                  >
                    Marcar como non lida
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingProjectContact}
                    onClick={() => handleDeleteProjectContact(selectedProjectContact.id)}
                    data-testid="proposal-delete"
                    className="text-xs font-bold uppercase tracking-widest text-red-600 hover:text-red-800 disabled:opacity-50"
                  >
                    {isDeletingProjectContact ? 'Borrando...' : 'Borrar proposta'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
  );

  const renderReservationsTable = () => (
    <div className="space-y-4">
      {activeTab === 'reservations' && auth && (
        <ReservationCreateAdmin auth={auth} onCreated={() => { refreshAdminReservations(auth); refreshAvailabilityRange(); }} />
      )}
      {activeTab === 'reservations' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-3" data-testid="reservation-search">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={resQuery}
              onChange={(e) => { setResQuery(e.target.value); setResLimit(200); }}
              placeholder="Buscar por nome, teléfono, correo, observacións ou código"
              aria-label="Buscar reservas"
              className="flex-1 min-w-[14rem] border border-gray-200 rounded p-2 text-sm text-black"
            />
            <select value={resStatus} onChange={(e) => setResStatus(e.target.value)} aria-label="Estado" className="border border-gray-200 rounded p-2 text-sm text-black bg-white">
              <option value="">Todos os estados</option>
              <option value="PENDING">Pendentes</option>
              <option value="CONFIRMED">Confirmadas</option>
              <option value="CANCELLED">Canceladas</option>
              <option value="REJECTED">Rexeitadas</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {([['upcoming', 'Próximas'], ['past', 'Pasadas'], ['all', 'Todas']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={resScope === value && !resFrom && !resTo}
                onClick={() => { setResScope(value); setResFrom(''); setResTo(''); setResLimit(200); }}
                className={`px-4 py-1.5 rounded-full border text-[11px] font-bold uppercase tracking-widest transition-colors ${
                  resScope === value && !resFrom && !resTo ? 'bg-[#4a5d23] border-[#4a5d23] text-white' : 'border-gray-200 text-gray-500 hover:border-gray-400'
                }`}
              >
                {label}
              </button>
            ))}
            <span className="mx-1 text-gray-300">|</span>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-500">
              Dende
              <input type="date" value={resFrom} onChange={(e) => { setResFrom(e.target.value); setResLimit(200); }} className="border border-gray-200 rounded p-1.5 text-sm font-normal normal-case tracking-normal text-black" />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-500">
              Ata
              <input type="date" value={resTo} onChange={(e) => { setResTo(e.target.value); setResLimit(200); }} className="border border-gray-200 rounded p-1.5 text-sm font-normal normal-case tracking-normal text-black" />
            </label>
            {(resQuery || resStatus || resFrom || resTo || resScope !== 'upcoming') && (
              <button type="button" onClick={() => { setResQuery(''); setResStatus(''); setResScope('upcoming'); setResFrom(''); setResTo(''); setResLimit(200); }} className="ml-auto text-[11px] font-bold uppercase tracking-widest text-gray-500 hover:text-black">
                Limpar
              </button>
            )}
          </div>
          <div className="text-[11px] text-gray-400" data-testid="reservation-count">
            {isLoadingAdminReservations ? 'Buscando...' : `${reservationsForUi.length} reserva(s)`}
            {resScope !== 'upcoming' || resFrom || resTo ? ' · incluídas as pasadas' : ' · só as de hoxe en diante (usa «Pasadas» ou «Todas» para ver as anteriores)'}
          </div>
        </div>
      )}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
              <tr>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4">Data / Hora</th>
                <th className="px-6 py-4">Cliente</th>
                <th className="px-6 py-4">Pax</th>
                <th className="px-6 py-4">Observacións</th>
                <th className="px-6 py-4">Contacto</th>
                <th className="px-6 py-4 text-right">Accións</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(activeTab === 'reservations' ? reservationsForUi : reservationsForUi.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())).map((res) => (
                <tr key={res.id} className={`hover:bg-gray-50 transition-colors ${res.date < today ? 'opacity-70' : ''}`}>
                  <td className="px-6 py-4"><span className={`px-2 py-1 rounded-full text-[10px] uppercase font-bold tracking-wider ${res.status === 'confirmed' ? 'bg-green-100 text-green-800' : res.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'}`}>{res.status === 'pending' ? 'Pendente' : res.status === 'confirmed' ? 'Confirmada' : 'Cancelada'}</span></td>
                  <td className="px-6 py-4 text-gray-900 font-medium whitespace-nowrap">{res.date} <span className="text-gray-400">|</span> {res.time}</td>
                  <td className="px-6 py-4 text-gray-900 font-bold">{res.name}</td>
                  <td className="px-6 py-4 text-gray-900">{res.guests}</td>
                  <td className="px-6 py-4 text-gray-600 max-w-xs text-xs italic">{res.observations || '—'}</td>
                  <td className="px-6 py-4 text-gray-500"><div className="flex flex-col"><span>{res.phone}</span><span className="text-xs">{res.email}</span></div></td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                    {auth && res.status === 'pending' && (
                      <>
                        <button
                          onClick={async () => {
                            if (!auth) return;
                            try {
                              await backendApi.admin.confirmReservation(auth, res.id);
                              await refreshAdminReservations(auth);
                            } catch {
                              setAdminReservationsMessage('Non se puido confirmar a reserva.');
                            }
                          }}
                          className="text-green-600 hover:text-green-800 font-bold text-xs uppercase"
                        >
                          Aceptar
                        </button>
                        <button
                          onClick={async () => {
                            if (!auth) return;
                            const reason = window.prompt('Motivo da cancelación', 'Non temos sitio') ?? '';
                            if (!reason.trim()) return;
                            try {
                              await backendApi.admin.cancelReservation(auth, res.id, reason.trim());
                              await refreshAdminReservations(auth);
                            } catch {
                              setAdminReservationsMessage('Non se puido cancelar a reserva.');
                            }
                          }}
                          className="text-red-600 hover:text-red-800 font-bold text-xs uppercase"
                        >
                          Rexeitar
                        </button>
                      </>
                    )}
                    {auth && res.status === 'confirmed' && (
                      <button
                        onClick={async () => {
                          if (!auth) return;
                          const reason = window.prompt('Motivo da cancelación', 'Non podo atender a reserva') ?? '';
                          if (!reason.trim()) return;
                          try {
                            await backendApi.admin.cancelReservation(auth, res.id, reason.trim());
                            await refreshAdminReservations(auth);
                          } catch {
                            setAdminReservationsMessage('Non se puido cancelar a reserva.');
                          }
                        }}
                        className="text-red-600 hover:text-red-800 font-bold text-xs uppercase"
                      >
                        Cancelar
                      </button>
                    )}
                    {!auth && (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                    {auth && res.status !== 'pending' && res.status !== 'confirmed' && (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {reservationsForUi.length === 0 && <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-400 italic">{activeTab === 'reservations' ? 'Non hai reservas con ese filtro.' : 'Non hai reservas rexistradas.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {activeTab === 'reservations' && auth && reservationsForUi.length >= resLimit && (
        <div className="text-center">
          <button type="button" onClick={() => setResLimit((n) => n + 200)} className="px-5 py-2 rounded border border-gray-300 text-xs font-bold uppercase tracking-widest text-gray-600 hover:border-black">
            Cargar máis
          </button>
        </div>
      )}

      {activeTab === 'reservations' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex flex-col gap-6">
            {auth && <ReservationRulesAdmin auth={auth} onSaved={() => refreshAvailabilityRange()} />}

            <div>
              <div className="text-xs uppercase tracking-widest text-gray-400 font-bold">Xestión de horarios</div>
              <div className="text-sm text-gray-600">Crea xanelas de servizo. Podes usar rangos de datas e dúas quendas diarias.</div>
            </div>

            <form
              className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!auth) return;
                if (!serviceWindowDate) return;
                
                setIsCreatingServiceWindow(true);
                setServiceWindowMessage('Iniciando creación de slots...');

                try {
                    const dates: string[] = [];
                    if (useDateRange && serviceWindowDateEnd) {
                        const start = new Date(serviceWindowDate);
                        const end = new Date(serviceWindowDateEnd);
                        // Prevent infinite loop if end < start
                        if (end >= start) {
                            let curr = start;
                            while (curr <= end) {
                                dates.push(curr.toISOString().split('T')[0]);
                                curr.setDate(curr.getDate() + 1);
                            }
                        } else {
                             dates.push(serviceWindowDate);
                        }
                    } else {
                        dates.push(serviceWindowDate);
                    }

                    let success = 0;
                    let fails = 0;

                    for (const d of dates) {
                        const [yyyy, mm, dd] = d.split('-');
                        const apiDate = `${dd}-${mm}-${yyyy}`;

                        // Shift 1
                        try {
                             await backendApi.admin.addServiceWindow(auth, { date: apiDate, start: serviceWindowStart, end: serviceWindowEnd });
                             success++;
                        } catch {
                            fails++;
                        }

                        // Shift 2
                        if (useSecondShift) {
                            try {
                                await backendApi.admin.addServiceWindow(auth, { date: apiDate, start: serviceWindowStart2, end: serviceWindowEnd2 });
                                success++;
                            } catch {
                                fails++;
                            }
                        }
                    }
                    
                    setServiceWindowMessage(`Proceso finalizado. Creados: ${success}, Erros: ${fails}`);
                    refreshAvailabilityRange();
                } catch (err) {
                  setServiceWindowMessage('Erro crítico no proceso.');
                } finally {
                  setIsCreatingServiceWindow(false);
                }
              }}
            >
              {/* Date Selection */}
              <div className="space-y-2">
                 <div className="flex items-center gap-2">
                    <input 
                        type="checkbox" 
                        id="useDateRange" 
                        checked={useDateRange} 
                        onChange={(e) => setUseDateRange(e.target.checked)}
                        className="rounded border-gray-300 text-[#4a5d23] focus:ring-[#4a5d23]"
                    />
                    <label htmlFor="useDateRange" className="text-xs uppercase font-bold text-gray-500 cursor-pointer">Usar Rango de Datas</label>
                 </div>
                 <div className="flex flex-wrap gap-4">
                     <div className="flex flex-col">
                        <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Data Inicio</label>
                        <input
                          type="date"
                          value={serviceWindowDate}
                          onChange={(e) => setServiceWindowDate(e.target.value)}
                          className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                        />
                     </div>
                     {useDateRange && (
                         <div className="flex flex-col">
                            <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Data Fin</label>
                            <input
                              type="date"
                              value={serviceWindowDateEnd}
                              onChange={(e) => setServiceWindowDateEnd(e.target.value)}
                              className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                            />
                         </div>
                     )}
                 </div>
              </div>

              <div className="h-px bg-gray-200 my-2"></div>

              {/* Shifts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Shift 1 */}
                  <div className="space-y-2">
                      <div className="text-xs font-bold text-gray-700">Quenda 1</div>
                      <div className="flex gap-2">
                          <div className="flex flex-col">
                            <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Inicio</label>
                            <input
                              type="time"
                              value={serviceWindowStart}
                              onChange={(e) => setServiceWindowStart(e.target.value)}
                              className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                            />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Fin</label>
                            <input
                              type="time"
                              value={serviceWindowEnd}
                              onChange={(e) => setServiceWindowEnd(e.target.value)}
                              className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                            />
                          </div>
                      </div>
                  </div>

                  {/* Shift 2 */}
                  <div className="space-y-2">
                       <div className="flex items-center gap-2 mb-1">
                            <input 
                                type="checkbox" 
                                id="useSecondShift" 
                                checked={useSecondShift} 
                                onChange={(e) => setUseSecondShift(e.target.checked)}
                                className="rounded border-gray-300 text-[#4a5d23] focus:ring-[#4a5d23]"
                            />
                            <label htmlFor="useSecondShift" className="text-xs font-bold text-gray-700 cursor-pointer">Quenda 2</label>
                       </div>
                       
                       <div className={`flex gap-2 transition-opacity ${!useSecondShift ? 'opacity-50 pointer-events-none' : ''}`}>
                          <div className="flex flex-col">
                            <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Inicio</label>
                            <input
                              type="time"
                              value={serviceWindowStart2}
                              onChange={(e) => setServiceWindowStart2(e.target.value)}
                              className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                            />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-[10px] uppercase tracking-widest text-gray-500 mb-1 font-bold">Fin</label>
                            <input
                              type="time"
                              value={serviceWindowEnd2}
                              onChange={(e) => setServiceWindowEnd2(e.target.value)}
                              className="border border-gray-200 rounded px-3 py-2 text-sm text-black bg-white"
                            />
                          </div>
                      </div>
                  </div>
              </div>

              <div className="pt-2">
                  <button
                    type="submit"
                    disabled={!auth || isCreatingServiceWindow || !serviceWindowDate}
                    className="bg-[#4a5d23] text-white px-5 py-2 rounded font-bold uppercase tracking-widest text-xs hover:bg-[#5b722d] disabled:opacity-40"
                  >
                    {isCreatingServiceWindow ? 'Procesando...' : 'Xerar Slots'}
                  </button>
              </div>
            </form>
          </div>

          {serviceWindowMessage && (
            <div className="mt-4 text-sm text-gray-600">
              {serviceWindowMessage}
            </div>
          )}

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-widest text-gray-400 font-bold">Slots activos</div>
                <div className="text-sm text-gray-600">Disponibilidade (partySize=0) nos próximos 30 días.</div>
              </div>
              <button
                type="button"
                onClick={() => refreshAvailabilityRange()}
                disabled={isLoadingAvailabilityRange}
                className="border border-gray-200 text-gray-700 px-4 py-2 rounded font-bold uppercase tracking-widest text-xs hover:bg-gray-50 disabled:opacity-40"
              >
                {isLoadingAvailabilityRange ? 'Cargando...' : 'Refrescar'}
              </button>
            </div>

            {availabilityRangeMessage && (
              <div className="mt-3 text-sm text-gray-600">{availabilityRangeMessage}</div>
            )}

            {!availabilityRangeMessage && !isLoadingAvailabilityRange && (
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(availabilityRange?.days || [])
                  .map((d) => ({
                    date: d.date,
                    times: (d.slots || []).filter((s) => s.available).map((s) => s.time),
                  }))
                  .filter((d) => d.times.length > 0)
                  .map((day) => (
                    <div key={day.date} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs uppercase tracking-widest text-gray-500 font-bold">{day.date}</div>
                        <button
                          type="button"
                          onClick={() => deleteServiceWindowsByDate(day.date)}
                          disabled={!auth || isDeletingServiceWindowsByDate === day.date}
                          className="text-red-600 hover:text-red-800 font-bold text-[10px] uppercase tracking-widest disabled:opacity-40"
                        >
                          {isDeletingServiceWindowsByDate === day.date ? 'Eliminando...' : 'Eliminar'}
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {day.times.map((t) => (
                          <span key={t} className="px-2 py-1 rounded-md bg-white border border-gray-200 text-xs text-gray-700 font-bold">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}

                {(availabilityRange?.days || [])
                  .map((d) => (d.slots || []).filter((s) => s.available).length)
                  .reduce((acc, n) => acc + n, 0) === 0 && (
                  <div className="text-sm text-gray-500 italic">Non hai slots activos nos próximos 30 días.</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderCustomers = () => (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
       {isLoadingCustomers ? (
         <div className="px-6 py-8 text-sm text-gray-400 italic">Cargando clientes...</div>
       ) : customers.length === 0 ? (
         <div className="px-6 py-8 text-sm text-gray-400 italic">Non hai clientes rexistrados.</div>
       ) : (
       <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
            <tr>
              <th className="px-6 py-4">Nome</th>
              <th className="px-6 py-4">Email</th>
              <th className="px-6 py-4">Teléfono</th>
              <th className="px-6 py-4">Reservas</th>
              <th className="px-6 py-4">Rexistro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {customers.map((cust) => (
                <tr key={cust.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-bold text-gray-900">{cust.name}</td>
                  <td className="px-6 py-4 text-gray-600">{cust.email}</td>
                  <td className="px-6 py-4 text-gray-600">{cust.phone}</td>
                  <td className="px-6 py-4 text-gray-600 font-bold">{cust.reservationCount}</td>
                  <td className="px-6 py-4 text-gray-400">{new Date(cust.createdAt).toLocaleDateString('gl-ES')}</td>
                </tr>
            ))}
          </tbody>
        </table>
       </div>
       )}
    </div>
  );

  const renderSiteControls = () => {
    const maintenanceOn = siteMaintenance ?? isTruthyConfig(adminConfigItems.find((it) => it.key === MAINTENANCE_KEY)?.value);
    const reservationsOn = isTruthyConfig(adminConfigItems.find((it) => it.key === RESERVATIONS_KEY)?.value);
    const Toggle = ({ on, busy, onClick, label }: { on: boolean; busy: boolean; onClick: () => void; label: string }) => (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={busy}
        onClick={onClick}
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors duration-300 disabled:opacity-50 ${on ? 'bg-[#4a5d23]' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ${on ? 'translate-x-7' : 'translate-x-1'}`} />
      </button>
    );

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className={`lg:col-span-2 rounded-xl border p-6 transition-colors ${maintenanceOn ? 'bg-amber-50 border-amber-300' : 'bg-white border-gray-200'}`}>
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className="text-xs uppercase tracking-widest font-bold text-gray-400">Modo mantemento</div>
              <div className="mt-1 text-lg font-bold text-gray-900">
                {maintenanceOn ? 'A web está pechada ao público' : 'A web está aberta ao público'}
              </div>
              <p className="mt-2 text-sm text-gray-600 max-w-xl">
                Cando está activo, os visitantes ven unha páxina de mantemento e a API pública non responde.
                Ti, coa sesión iniciada, podes seguir navegando a web con normalidade.
              </p>
            </div>
            <Toggle
              on={maintenanceOn}
              busy={isTogglingFlag !== null}
              label="Activar modo mantemento"
              onClick={() => {
                if (!maintenanceOn && !window.confirm('Activar o modo mantemento? A web deixará de estar dispoñible para o público.')) return;
                toggleFlag(MAINTENANCE_KEY, !maintenanceOn);
              }}
            />
          </div>
          <div className="mt-5">
            <label className="block text-[10px] uppercase tracking-widest font-bold text-gray-500 mb-2">Mensaxe para os visitantes (opcional)</label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={maintenanceMessageDraft}
                onChange={(e) => setMaintenanceMessageDraft(e.target.value)}
                placeholder="Estamos a poñer a punto a taberna. Volvemos moi pronto."
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-[#4a5d23]/40"
              />
              <button
                type="button"
                disabled={isTogglingFlag !== null}
                onClick={async () => {
                  setFlagError('');
                  setIsTogglingFlag(MAINTENANCE_MESSAGE_KEY);
                  try {
                    await saveConfigValue(MAINTENANCE_MESSAGE_KEY, maintenanceMessageDraft.trim());
                  } catch {
                    setFlagError('Non se puido gardar a mensaxe.');
                  } finally {
                    setIsTogglingFlag(null);
                  }
                }}
                className="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest border border-gray-300 text-gray-700 hover:border-black hover:text-black disabled:opacity-40"
              >
                Gardar mensaxe
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest font-bold text-gray-400">Reservas online</div>
              <div className="mt-1 text-lg font-bold text-gray-900">{reservationsOn ? 'Activas' : 'Desactivadas'}</div>
            </div>
            <Toggle
              on={reservationsOn}
              busy={isTogglingFlag !== null}
              label="Activar reservas online"
              onClick={() => toggleFlag(RESERVATIONS_KEY, !reservationsOn)}
            />
          </div>
          <p className="text-sm text-gray-600">Mostra ou oculta o formulario de reservas na web.</p>
        </div>

        {flagError && (
          <div className="lg:col-span-3 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">{flagError}</div>
        )}
      </div>
    );
  };

  const renderConfigManagement = () => (
    <>
    {renderSiteControls()}
    {auth && (
      <div className="mb-8 space-y-4">
        <ScheduleEditor auth={auth} configKey="horario" title="Horario da portada" hint="Días e horas de apertura que se amosan no inicio." />
        <ScheduleEditor auth={auth} configKey="horario-cocina" title="Horario da cociña" hint="Amósase na carta (apartado Cociña) e en Reservas." />
      </div>
    )}
    {auth && <SiteIconAdmin auth={auth} />}
    {auth && <SiteFileAdmin auth={auth} />}
    {auth && <NavAdmin auth={auth} />}
    <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
      <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest text-gray-400 font-bold">Configuración</div>
          <div className="text-sm text-gray-600">Valores do sistema (ex: reserva-activa)</div>
        </div>
        <button
          onClick={() => {
            if (!auth) return;
            setIsLoadingAdminConfig(true);
            backendApi.admin
              .listConfig(auth)
              .then((items) => {
                const next = Array.isArray(items) ? items : [];
                setAdminConfigItems(next);
                setAdminConfigDraft(next.reduce((acc, it) => ({ ...acc, [it.key]: it.value }), {} as Record<string, string>));
              })
              .catch(() => {
                setAdminConfigItems([]);
                setAdminConfigDraft({});
              })
              .finally(() => {
                setIsLoadingAdminConfig(false);
              });
          }}
          className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-black"
        >
          Recargar
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
            <tr>
              <th className="px-6 py-4">Key</th>
              <th className="px-6 py-4">Value</th>
              <th className="px-6 py-4 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {adminConfigItems.filter((it) => it.key !== 'horario' && it.key !== 'horario-cocina' && it.key !== 'icono-web' && !RESERVATION_RULE_KEYS.includes(it.key)).map((it) => (
              <tr key={it.key} className="hover:bg-gray-50">
                <td className="px-6 py-4 align-top">
                  <div className="font-mono text-xs text-gray-700">{it.key}</div>
                  {CONFIG_DESCRIPTIONS[it.key] && (
                    <div className="mt-1 text-[11px] text-gray-400 max-w-xs leading-snug">{CONFIG_DESCRIPTIONS[it.key]}</div>
                  )}
                </td>
                <td className="px-6 py-4">
                  <input
                    type="text"
                    value={adminConfigDraft[it.key] ?? ''}
                    onChange={(e) => setAdminConfigDraft((prev) => ({ ...prev, [it.key]: e.target.value }))}
                    className="w-full border border-gray-200 rounded p-2 text-sm text-black"
                    placeholder={it.key === 'url-google-maps' ? 'https://maps.app.goo.gl/...' : undefined}
                  />
                  {it.key === 'url-google-maps' && (adminConfigDraft[it.key] ?? '').trim() !== '' && (
                    safeExternalUrl(adminConfigDraft[it.key]) ? (
                      <a href={safeExternalUrl(adminConfigDraft[it.key]) as string} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-[11px] font-bold uppercase tracking-widest text-[#4a5d23] hover:underline">
                        Probar ligazón ↗
                      </a>
                    ) : (
                      <div className="mt-1 text-[11px] text-red-600">A ligazón debe comezar por https://</div>
                    )
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <button
                    onClick={async () => {
                      if (!auth) return;
                      const nextValue = adminConfigDraft[it.key] ?? '';
                      try {
                        setSavingConfigKey(it.key);
                        await saveConfigValue(it.key, nextValue);
                        if (it.key === MAINTENANCE_KEY || it.key === RESERVATIONS_KEY) onSessionChange?.(true);
                      } catch {
                        // ignore
                      } finally {
                        setSavingConfigKey(null);
                      }
                    }}
                    className="text-xs font-bold uppercase tracking-widest text-[#4a5d23] hover:text-green-800 disabled:opacity-30"
                    disabled={savingConfigKey === it.key}
                  >
                    Gardar
                  </button>
                </td>
              </tr>
            ))}

            {isLoadingAdminConfig && (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-gray-400 italic">
                  Cargando configuración...
                </td>
              </tr>
            )}

            {!isLoadingAdminConfig && adminConfigItems.length === 0 && (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-gray-400 italic">
                  Non hai configuración dispoñible.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
    </>
  );

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#0d0f0a] flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-2 border-white/10 border-t-[#8aa64a] animate-spin" aria-label="Cargando" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0d0f0a] grain flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-[#4a5d23]/25 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[420px] h-[420px] rounded-full bg-[#4a5d23]/10 blur-3xl" />
        <div className="relative w-full max-w-md animate-in fade-in zoom-in-95">
          <div className="text-center mb-10">
            <div className="text-white text-3xl font-black tracking-[0.2em]">A RIALA</div>
            <div className="text-[#8aa64a] text-xs tracking-[0.6em] mt-2">TABERNA · CRM</div>
          </div>
          <form onSubmit={handleLogin} className="bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-2xl p-8 space-y-5 shadow-2xl">
            <div>
              <label htmlFor="cmr-user" className="block text-[10px] font-bold uppercase tracking-[0.25em] text-white/50 mb-2">Usuario</label>
              <input
                id="cmr-user"
                type="text"
                autoComplete="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-white/25 focus:outline-none focus:border-[#8aa64a] transition-colors"
                placeholder="admin"
              />
            </div>
            <div>
              <label htmlFor="cmr-pass" className="block text-[10px] font-bold uppercase tracking-[0.25em] text-white/50 mb-2">Contrasinal</label>
              <input
                id="cmr-pass"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-white/25 focus:outline-none focus:border-[#8aa64a] transition-colors"
                placeholder="••••••••"
              />
            </div>
            {error && <p className="text-red-400 text-xs font-bold tracking-wide">{error}</p>}
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-[#4a5d23] text-white py-3.5 rounded-lg font-bold uppercase tracking-[0.25em] text-sm hover:bg-[#5b722d] transition-colors disabled:opacity-50"
            >
              {isLoggingIn ? 'Entrando…' : 'Entrar'}
            </button>
            <button type="button" onClick={onExit} className="w-full text-white/40 text-[10px] uppercase font-bold tracking-[0.25em] pt-2 hover:text-white transition-colors">
              ← Volver á web
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabLabel = (tab: string) =>
    tab === 'dashboard' ? 'Panel Principal'
      : tab === 'reservations' ? 'Reservas'
      : tab === 'proposals' ? `Propostas (${projectContactsNewCount})`
      : tab === 'customers' ? 'Clientes'
      : tab === 'menu' ? 'Xestión Carta'
      : tab === 'events' ? 'Xestión Eventos'
      : tab === 'gallery' ? 'Galería'
      : tab === 'analytics' ? 'Estatísticas'
      : 'Config';

  return (
    <div className="min-h-screen bg-[#f4f4f1] text-gray-800 font-sans">
      <header className="bg-[#0d0f0a] text-white">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-[0.15em]">A RIALA <span className="font-light text-[#8aa64a]">CRM</span></h1>
            <p className="text-white/40 text-xs tracking-widest uppercase mt-1">Panel de xestión e relación con clientes</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {siteMaintenance !== null && (
              <button
                type="button"
                onClick={() => setActiveTab('config')}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest border transition-colors ${siteMaintenance ? 'border-amber-400/60 text-amber-300 hover:bg-amber-400/10' : 'border-white/15 text-white/60 hover:text-white'}`}
                title="Xestionar modo mantemento"
              >
                <span className={`h-2 w-2 rounded-full ${siteMaintenance ? 'bg-amber-400 animate-pulse' : 'bg-[#8aa64a]'}`} />
                {siteMaintenance ? 'Web en mantemento' : 'Web en liña'}
              </button>
            )}
            <button onClick={onExit} className="text-[10px] bg-white text-black px-4 py-2 rounded-full font-bold hover:bg-[#8aa64a] hover:text-white transition-colors uppercase tracking-widest">Ver a web</button>
            <button onClick={handleLogout} className="text-[10px] border border-white/15 text-white/60 px-4 py-2 rounded-full font-bold hover:text-white hover:border-white/40 transition-colors uppercase tracking-widest">Pechar sesión</button>
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-6 md:px-12 flex gap-6 overflow-x-auto no-scrollbar">
          {['dashboard', 'reservations', 'proposals', 'customers', 'menu', 'events', 'gallery', 'analytics', 'config'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab as any)} className={`pb-3 pt-1 uppercase text-[11px] font-bold tracking-widest transition-colors whitespace-nowrap border-b-2 ${activeTab === tab ? 'border-[#8aa64a] text-white' : 'border-transparent text-white/40 hover:text-white/80'}`}>
              {tabLabel(tab)}
            </button>
          ))}
        </nav>
      </header>
      <div className="max-w-7xl mx-auto p-6 md:p-12">
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {activeTab === 'dashboard' && renderDashboard()}
            {(activeTab === 'dashboard' || activeTab === 'reservations') && renderReservationsTable()}
            {activeTab === 'proposals' && renderProposalsManagement()}
            {activeTab === 'customers' && renderCustomers()}
            {activeTab === 'menu' && renderMenuManagement()}
            {activeTab === 'events' && renderEventManagement()}
            {activeTab === 'gallery' && auth && <GalleryAdmin auth={auth} />}
            {activeTab === 'analytics' && auth && <AnalyticsAdmin auth={auth} />}
            {activeTab === 'config' && renderConfigManagement()}
        </div>
      </div>
    </div>
  );
};

export default CMRSection;
