
import React, { useState, useMemo, useEffect } from 'react';
import Navbar from './components/Navbar';
import MenuSection from './components/MenuSection';
import CMRSection from './components/CMRSection';
import ProjectSection from './components/ProjectSection';
import LegalSection from './components/LegalSection';
import CookieBanner from './components/CookieBanner';
import Logo from './components/Logo';
import UpcomingEventsSection from './components/UpcomingEventsSection';
import MaintenancePage from './components/MaintenancePage';
import { translateValue, useI18n } from './i18n/LanguageContext';
import { format } from './i18n/translations';
import LanguageSwitcher from './components/LanguageSwitcher';
import AddressLink from './components/AddressLink';
import { useNav } from './i18n/NavConfig';
import GallerySection from './components/GallerySection';
import HeroBackground from './components/HeroBackground';
import { Section, MenuItem, EventItem, Reservation, ProjectProposal } from './types';
import { useSeo } from './services/seo';
import { seoFor } from './i18n/seo';
import { trackPageView } from './services/analytics';
import { backendApi, BackendReservationOut, BackendGallery, BackendPublicPhoto, BackendEventCategory } from './services/backendApi';

const App: React.FC = () => {
  const { t, locale, lang } = useI18n();
  const nav = useNav();
  const [activeSection, setActiveSection] = useState<Section>(Section.HOME);
  const [reservationDetailId, setReservationDetailId] = useState<string | null>(null);
  const [reservationDetail, setReservationDetail] = useState<BackendReservationOut | null>(null);
  const [isLoadingReservationDetail, setIsLoadingReservationDetail] = useState(false);
  const [reservationDetailError, setReservationDetailError] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [isCancellingReservation, setIsCancellingReservation] = useState(false);
  const [cancelReservationMessage, setCancelReservationMessage] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [eventFilter, setEventFilter] = useState<string>('Todos');

  const defaultHomeHeroImageUrl =
    'https://images.unsplash.com/photo-1543007630-9710e4a00a20?q=80&w=2000&auto=format&fit=crop&grayscale';

  const sectionToPath = (section: Section): string => {
    switch (section) {
      case Section.HOME:
        return '/home';
      case Section.EVENTS:
        return '/axenda';
      case Section.GALLERY:
        return '/galeria';
      case Section.MENU:
        return '/carta';
      case Section.RESERVATIONS:
        return '/reservas';
      case Section.PROJECTS:
        return '/proxectos';
      case Section.CAREERS:
        return '/equipo';
      case Section.LEGAL:
        return '/legal';
      case Section.PRIVACY:
        return '/privacidade';
      case Section.COOKIES:
        return '/cookies';
      case Section.CMR:
        return '/crm';
      default:
        return '/home';
    }
  };

  const getReservationIdFromPath = (pathname: string): string | null => {
    const raw = String(pathname || '/').trim();
    const m = /^\/reservas\/([^/]+)\/?$/.exec(raw);
    if (!m) return null;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  };

  const pathToSection = (pathname: string): Section => {
    const clean = String(pathname || '/').trim().toLowerCase();
    if (clean === '/' || clean === '/home') return Section.HOME;
    if (clean === '/axenda') return Section.EVENTS;
    if (clean === '/galeria') return Section.GALLERY;
    if (clean === '/carta') return Section.MENU;
    if (clean === '/reservas' || clean.startsWith('/reservas/')) return Section.RESERVATIONS;
    if (clean === '/proxectos') return Section.PROJECTS;
    if (clean === '/equipo' || clean === '/traballa') return Section.CAREERS;
    if (clean === '/legal') return Section.LEGAL;
    if (clean === '/privacidade') return Section.PRIVACY;
    if (clean === '/cookies') return Section.COOKIES;
    if (clean === '/crm' || clean === '/cmr') return Section.CMR;
    return Section.HOME;
  };

  // Se o admin oculta unha sección, quen entre pola súa ligazón directa vai ao inicio.
  useEffect(() => {
    if (nav.isHidden(activeSection)) {
      setActiveSection(Section.HOME);
      window.history.replaceState({}, '', '/');
    }
  }, [nav, activeSection]);

  const navigateToSection = (section: Section, opts?: { replace?: boolean }) => {
    setActiveSection(section);

    const target = sectionToPath(section);
    const current = window.location.pathname || '/';

    if (section === Section.HOME) {
      if (current !== '/' && current !== '/home') {
        const method = opts?.replace ? 'replaceState' : 'pushState';
        window.history[method]({}, '', '/');
      }
      return;
    }

    if (current !== target) {
      const method = opts?.replace ? 'replaceState' : 'pushState';
      window.history[method]({}, '', target);
    }
  };

  useEffect(() => {
    const initialPath = window.location.pathname;
    const initialReservationId = getReservationIdFromPath(initialPath);
    setReservationDetailId(initialReservationId);
    const initial = pathToSection(initialPath);
    if (initial !== activeSection) {
      setActiveSection(initial);
    }

    const onPopState = () => {
      const path = window.location.pathname;
      setReservationDetailId(getReservationIdFromPath(path));
      const next = pathToSection(path);
      setActiveSection(next);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!reservationDetailId) {
      setReservationDetail(null);
      setReservationDetailError('');
      setCancelReason('');
      setCancelReservationMessage('');
      return;
    }

    let cancelled = false;
    setIsLoadingReservationDetail(true);
    setReservationDetailError('');
    setCancelReservationMessage('');

    backendApi
      .getReservation(reservationDetailId)
      .then((res) => {
        if (cancelled) return;
        setReservationDetail(res);
      })
      .catch(() => {
        if (cancelled) return;
        setReservationDetail(null);
        setReservationDetailError(t.reservationDetail.loadError);
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoadingReservationDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reservationDetailId]);

  const [isReservationsEnabled, setIsReservationsEnabled] = useState<boolean>(true);
  const [contactPhone, setContactPhone] = useState<string>('');
  // null = o backend non ten a clave (versión antiga): úsase o texto por defecto.
  const [contactAddress, setContactAddress] = useState<string | null>(null);
  const [mapsUrl, setMapsUrl] = useState<string>('');
  const [contactMail, setContactMail] = useState<string>('');
  const [scheduleText, setScheduleText] = useState<string>('');
  const [kitchenHoursText, setKitchenHoursText] = useState<string>('');
  const [homeHeroImageUrl, setHomeHeroImageUrl] = useState<string>('');
  const [isConfigResolved, setIsConfigResolved] = useState<boolean>(false);

  // --- MODO MANTEMENTO ---
  const [siteStatus, setSiteStatus] = useState<{ loading: boolean; maintenance: boolean; message: string | null; adminPreview: boolean }>({
    loading: true,
    maintenance: false,
    message: null,
    adminPreview: false,
  });
  const [dataVersion, setDataVersion] = useState(0);

  const refreshSiteStatus = () => {
    backendApi
      .getStatus()
      .then((st) => {
        setSiteStatus({
          loading: false,
          maintenance: !!st?.maintenance,
          message: st?.message ?? null,
          adminPreview: !!st?.adminPreview,
        });
      })
      .catch(() => {
        // Se o backend non responde, non bloqueamos a web.
        setSiteStatus((prev) => ({ ...prev, loading: false }));
      })
      .finally(() => setDataVersion((v) => v + 1));
  };

  useEffect(() => {
    refreshSiteStatus();
  }, []);

  useSeo(activeSection, lang, { noindex: !!reservationDetailId });

  // Analítica propia: unha visita por páxina (tamén en mantemento; non conta o CRM).
  useEffect(() => {
    if (siteStatus.loading) return;
    trackPageView(window.location.pathname || '/', lang);
  }, [activeSection, reservationDetailId, siteStatus.loading]);

  // Icona da web (favicon) configurable; funciona tamén en modo mantemento.
  useEffect(() => {
    let cancelled = false;
    backendApi
      .getConfig()
      .then((items) => {
        if (cancelled || !Array.isArray(items)) return;
        const uid = String(items.find((it) => it.key === 'icono-web')?.value ?? '').trim();
        if (!/^[0-9a-f]{24}$/i.test(uid)) return;
        const href = `/api/v1/photos/${uid}/icon`;
        let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.type = 'image/png';
        link.href = href;
        let apple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
        if (!apple) {
          apple = document.createElement('link');
          apple.rel = 'apple-touch-icon';
          document.head.appendChild(apple);
        }
        apple.href = href;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const canSeeSite = !siteStatus.loading && (!siteStatus.maintenance || siteStatus.adminPreview);

  // --- DATA STATE ---
  const [foodMenu, setFoodMenu] = useState<MenuItem[]>([]);
  const [wineMenu, setWineMenu] = useState<MenuItem[]>([]);
  const [foodCategoryOrder, setFoodCategoryOrder] = useState<Array<string>>([]);
  const [wineCategoryOrder, setWineCategoryOrder] = useState<Array<string>>([]);
  // Nomes das etiquetas do menú noutros idiomas (o nome base, en galego, é a clave).
  const [menuTagNames, setMenuTagNames] = useState<Record<string, { es?: string | null; en?: string | null }>>({});
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventCategories, setEventCategories] = useState<BackendEventCategory[]>([]);
  const [covers, setCovers] = useState<BackendPublicPhoto[]>([]);
  const [isCoversResolved, setIsCoversResolved] = useState(false);
  const [gallery, setGallery] = useState<BackendGallery | null>(null);
  const [isGalleryLoading, setIsGalleryLoading] = useState(false);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [proposals, setProposals] = useState<ProjectProposal[]>([]);

  useEffect(() => {
    if (dataVersion === 0) return;
    let cancelled = false;

    backendApi
      .getConfig()
      .then((items) => {
        if (cancelled) return;
        if (!Array.isArray(items)) return;

        const lim = (key: string, fallback: number) => {
          const n = parseInt(String(items.find((it) => it.key === key)?.value ?? ''), 10);
          return Number.isFinite(n) && n > 0 ? n : fallback;
        };
        const pMin = lim('reservas-min-persoas', 1);
        const pMax = Math.max(pMin, lim('reservas-max-persoas', 6));
        setPartyLimits({ min: pMin, max: pMax });
        setFormGuests((g) => Math.min(pMax, Math.max(pMin, Number.isFinite(g) ? g : pMin)));

        const reserva = items.find((it) => it.key === 'reserva-activa');
        if (reserva) {
          const raw = String(reserva.value ?? '').trim().toLowerCase();
          if (raw === 'false' || raw === '0' || raw === 'no') {
            setIsReservationsEnabled(false);
          } else if (raw === 'true' || raw === '1' || raw === 'si' || raw === 'sí' || raw === 'yes') {
            setIsReservationsEnabled(true);
          }
        }

        const phone = items.find((it) => it.key === 'telefono-contacto');
        if (phone) setContactPhone(String(phone.value ?? '').trim());

        const mail = items.find((it) => it.key === 'mail-contacto');
        if (mail) setContactMail(String(mail.value ?? '').trim());

        const address = items.find((it) => it.key === 'direccion');
        if (address) setContactAddress(String(address.value ?? '').trim());

        const maps = items.find((it) => it.key === 'url-google-maps');
        if (maps) setMapsUrl(String(maps.value ?? '').trim());

        const horario = items.find((it) => it.key === 'horario');
        if (horario) {
          setScheduleText(String(horario.value ?? '').trim());
        }

        const kitchen = items.find((it) => it.key === 'horario-cocina');
        if (kitchen) setKitchenHoursText(String(kitchen.value ?? '').trim());

        const homeImg = items.find((it) => it.key === 'url-img-home');
        const homeImgTypo = items.find((it) => it.key === 'url-img-hone');
        const resolvedHomeImg = homeImg ?? homeImgTypo;
        if (resolvedHomeImg) {
          setHomeHeroImageUrl(String(resolvedHomeImg.value ?? '').trim());
        }
      })
      .catch(() => {
        // ignore config errors
        if (cancelled) return;
      })
      .finally(() => {
        if (cancelled) return;
        setIsConfigResolved(true);
      });

    return () => {
      cancelled = true;
    };
  }, [dataVersion]);

  useEffect(() => {
    if (!canSeeSite) return;
    let cancelled = false;

    const flattenCategoryOrder = (nodes: Array<{ category: string; subcategory: string | null; orden: number; children: any[] }>): Array<string> => {
      const acc: Array<{ label: string; orden: number }> = [];

      const walk = (items: Array<{ category: string; subcategory: string | null; orden: number; children: any[] }>) => {
        items.forEach((n) => {
          const label = (n.subcategory ?? '').trim();
          if (label) {
            acc.push({ label, orden: Number(n.orden ?? 0) });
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

    backendApi
      .getMenu()
      .then((menu) => {
        if (cancelled) return;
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
        // keep local constants as fallback
      });

    Promise.all([backendApi.getMenuCategories('cocina'), backendApi.getMenuCategories('adega')])
      .then(([cocina, vino]) => {
        if (cancelled) return;
        const names: Record<string, { es?: string | null; en?: string | null }> = {};
        const collect = (nodes: Array<any>) =>
          (nodes || []).forEach((n) => {
            if (n.subcategory) names[String(n.subcategory).trim()] = { es: n.nameEs, en: n.nameEn };
            collect(n.children || []);
          });
        collect(Array.isArray(cocina) ? cocina : []);
        collect(Array.isArray(vino) ? vino : []);
        setMenuTagNames(names);
        setFoodCategoryOrder(Array.isArray(cocina) ? flattenCategoryOrder(cocina as any) : []);
        setWineCategoryOrder(Array.isArray(vino) ? flattenCategoryOrder(vino as any) : []);
      })
      .catch(() => {
        if (cancelled) return;
        setFoodCategoryOrder([]);
        setWineCategoryOrder([]);
      });

    backendApi
      .getCovers()
      .then((items) => {
        if (!cancelled) setCovers(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        // backend sen portadas (versión antiga): úsase a imaxe configurada ou a por defecto
      })
      .finally(() => {
        if (!cancelled) setIsCoversResolved(true);
      });

    backendApi
      .getEventCategories()
      .then((items) => {
        if (!cancelled) setEventCategories(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        // sen categorías configuradas: os filtros saen das que usan os eventos
      });

    backendApi
      .getEvents()
      .then((items) => {
        if (cancelled) return;
        const parseDateUTC = (raw: string | undefined | null): Date | null => {
          if (!raw) return null;
          const d = new Date(/[Zz+\-]\d{0,4}:?\d{0,2}$/.test(raw) ? raw : raw + 'Z');
          return isNaN(d.getTime()) ? null : d;
        };
        const mapped = items
            .filter((e) => !!e.title)
            .map((e) => {
              const tz = e.timezone || 'Europe/Madrid';
              const dtStart = parseDateUTC(e.dateStart);
              const dtEnd = parseDateUTC(e.dateEnd);
              const dt = (dtStart && dtStart.getFullYear() >= 2000) ? dtStart : dtEnd;
              const date = dt ? dt.toLocaleDateString('gl-ES', { day: '2-digit', month: 'short', timeZone: tz }).toUpperCase() : '';
              const time = dt ? dt.toLocaleTimeString('gl-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '';
              const sortTs = dt ? dt.getTime() : Number.POSITIVE_INFINITY;
              return {
                id: e.id,
                title: e.title,
                date,
                time,
                description: e.description,
                image: `/api/v1/events/${e.id}/image`,
                category: (e.category as any) as EventItem['category'],
                dateStart: e.dateStart,
                dateEnd: e.dateEnd ?? null,
                timezone: e.timezone,
                locationName: e.locationName ?? null,
                isPublished: e.isPublished,
                imageUrl: `/api/v1/events/${e.id}/image`,
                _sortTs: sortTs,
              };
            })
            .sort((a, b) => a._sortTs - b._sortTs);
        setEvents(mapped);
      })
      .catch(() => {
        // keep local constants as fallback
      });

    return () => {
      cancelled = true;
    };
  }, [canSeeSite, dataVersion]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const addressText = contactAddress ?? t.reservations.address;

  // Motivos de non dispoñibilidade que envía o backend (código FULL ou texto en galego).
  const slotReasonText = (reason?: string | null): string => {
    const raw = String(reason ?? '').trim();
    if (!raw) return t.reservations.errorSlot;
    if (raw === 'FULL') return t.reservations.reasonFull;
    if (raw.startsWith('Non se pode realizar a reserva automática')) return t.reservations.reasonStarted;
    return raw;
  };

  // Datas e horas dos eventos no idioma activo.
  const localizedEvents = useMemo(() => {
    return events.map((e) => {
      const ts = e._sortTs;
      if (ts == null || !Number.isFinite(ts)) return e;
      const dt = new Date(ts);
      const timeZone = e.timezone || 'Europe/Madrid';
      return {
        ...e,
        date: dt.toLocaleDateString(locale, { day: '2-digit', month: 'short', timeZone }).replace('.', '').toUpperCase(),
        time: dt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }),
      };
    });
  }, [events, locale]);

  // A galería cárgase só cando se abre a sección.
  useEffect(() => {
    if (activeSection !== Section.GALLERY || !canSeeSite || gallery) return;
    let cancelled = false;
    setIsGalleryLoading(true);
    backendApi
      .getGallery()
      .then((g) => {
        if (!cancelled) setGallery(g);
      })
      .catch(() => {
        if (!cancelled) setGallery({ folders: [], photos: [] });
      })
      .finally(() => {
        if (!cancelled) setIsGalleryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSection, canSeeSite, gallery]);

  // Etiqueta da carta/viños no idioma activo; sen tradución, o nome por defecto.
  const menuTagLabel = (name: string): string => {
    const tr = menuTagNames[name];
    if (lang === 'es' && tr?.es?.trim()) return tr.es.trim();
    if (lang === 'en' && tr?.en?.trim()) return tr.en.trim();
    return name;
  };

  useEffect(() => {
    if (canSeeSite) nav.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSeeSite]);

  // Nome da categoría no idioma activo: o configurado no CRM, se non o do dicionario, se non o orixinal.
  const categoryLabel = (name: string): string => {
    const cat = eventCategories.find((c) => c.name === name);
    if (lang === 'es' && cat?.nameEs) return cat.nameEs;
    if (lang === 'en' && cat?.nameEn) return cat.nameEn;
    return translateValue(t.events.categories, name);
  };

  // Filtros da axenda: só as categorías que teñen eventos, na orde configurada.
  const eventFilterOptions = useMemo(() => {
    const used = new Set(events.map((e) => String(e.category)).filter(Boolean));
    const ordered = eventCategories.map((c) => c.name).filter((n) => used.has(n));
    const extras = [...used].filter((n) => !eventCategories.some((c) => c.name === n));
    return ['Todos', ...ordered, ...extras];
  }, [events, eventCategories]);

  useEffect(() => {
    if (eventFilter !== 'Todos' && events.length > 0 && !eventFilterOptions.includes(eventFilter)) setEventFilter('Todos');
  }, [eventFilter, eventFilterOptions, events.length]);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'Todos') return localizedEvents;
    return localizedEvents.filter(e => e.category === eventFilter);
  }, [localizedEvents, eventFilter]);

  // Se cambia o idioma co detalle dun evento aberto, actualizar data/hora.
  useEffect(() => {
    setSelectedEvent((prev) => (prev ? localizedEvents.find((e) => e.id === prev.id) ?? prev : prev));
  }, [localizedEvents]);

  // Reservation Form Logic
  const [formDate, setFormDate] = useState('');
  const [formTime, setFormTime] = useState('');
  const [formGuests, setFormGuests] = useState(2);
  // Límites de persoas por reserva (configurables desde o CRM)
  const [partyLimits, setPartyLimits] = useState<{ min: number; max: number }>({ min: 1, max: 6 });
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formObservations, setFormObservations] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmittingReservation, setIsSubmittingReservation] = useState(false);

  const [availabilitySlots, setAvailabilitySlots] = useState<Array<{ time: string; available: boolean; reason?: string | null }>>([]);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);

  useEffect(() => {
    if (!isReservationsEnabled) {
      setAvailabilitySlots([]);
      setFormTime('');
      return;
    }
    if (!formDate) {
      setAvailabilitySlots([]);
      setFormTime('');
      return;
    }

    setIsLoadingAvailability(true);
    backendApi
      .getAvailability(formDate, formGuests)
      .then((res) => {
        setAvailabilitySlots(res.slots);
      })
      .catch(() => {
        setAvailabilitySlots([]);
      })
      .finally(() => setIsLoadingAvailability(false));
  }, [formDate, formGuests, isReservationsEnabled]);

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isReservationsEnabled) return;
    if (isSubmittingReservation) return;

    setFormError('');
    const selectedSlot = availabilitySlots.find(s => s.time === formTime);
    if (selectedSlot && !selectedSlot.available) {
      setFormSuccess(false);
      setFormError(slotReasonText(selectedSlot.reason));
      return;
    }

    if (!formEmail.trim()) {
      setFormSuccess(false);
      setFormError(t.reservations.errorEmailRequired);
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(formEmail.trim())) {
      setFormSuccess(false);
      setFormError(t.reservations.errorEmailInvalid);
      return;
    }

    const m = /^\d{4}-\d{2}-\d{2}$/.exec(formDate);
    if (!m) {
      setFormSuccess(false);
      setFormError(t.reservations.errorDate);
      return;
    }
    const [yyyy, mm, dd] = formDate.split('-');
    const apiDate = `${dd}-${mm}-${yyyy}`;

    try {
      setIsSubmittingReservation(true);
      const out = await backendApi.createReservation({
        date: apiDate,
        time: formTime,
        partySize: formGuests,
        customer: { name: formName, email: formEmail.trim(), phone: formPhone },
        notes: formObservations,
      });

      const newRes: Reservation = {
        id: out.id,
        date: out.date,
        time: out.time,
        guests: out.partySize,
        name: out.customer.name,
        email: out.customer.email || formEmail,
        phone: out.customer.phone || formPhone,
        observations: out.notes || undefined,
        status: 'pending',
        createdAt: out.createdAt,
      };

      setReservations((prev) => [newRes, ...prev]);
      setFormSuccess(true);
      setTimeout(() => {
        setFormSuccess(false);
        setFormError('');
        setFormName('');
        setFormEmail('');
        setFormPhone('');
        setFormObservations('');
        setFormDate('');
        setFormTime('');
      }, 5000);
    } catch {
      setFormSuccess(false);
      setFormError(t.reservations.errorGeneric);
    } finally {
      setIsSubmittingReservation(false);
    }
  };

  const handleProposalSubmit = (p: ProjectProposal) => {
    setProposals(prev => [p, ...prev]);
    backendApi.contactProjects({
      name: p.name,
      email: p.email,
      phone: p.phone,
      subject: p.title,
      message: `${p.description}\n\n${p.bio}\n\n${p.socials}`,
      consent: true,
      source: 'website',
      proposalTitle: p.title,
      proposalDiscipline: p.discipline,
      proposalDescription: p.description,
      proposalBio: p.bio,
      proposalSocials: p.socials,
      proposalHasFile: p.hasFile,
      proposalFileBase64: p.fileBase64,
    }).catch(() => {
      // ignore UI errors for now
    });
  };

  if (activeSection === Section.CMR) {
    return (
      <CMRSection 
        reservations={reservations}
        onUpdateStatus={(id, status) => setReservations(prev => prev.map(r => r.id === id ? { ...r, status } : r))}
        foodMenu={foodMenu} setFoodMenu={setFoodMenu} 
        wineMenu={wineMenu} setWineMenu={setWineMenu}
        events={events} setEvents={setEvents}
        proposals={proposals} setProposals={setProposals}
        onExit={() => {
          navigateToSection(Section.HOME);
          refreshSiteStatus();
        }}
        onSessionChange={() => refreshSiteStatus()}
      />
    );
  }

  if (siteStatus.loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white/80 text-xl font-black tracking-[0.3em] animate-pulse">A RIALA</div>
      </div>
    );
  }

  if (siteStatus.maintenance && !siteStatus.adminPreview) {
    return (
      <MaintenancePage
        message={siteStatus.message}
        contactPhone={contactPhone}
        contactMail={contactMail}
        address={addressText}
        mapsUrl={mapsUrl}
      />
    );
  }

  const maintenancePreviewBadge = siteStatus.maintenance && siteStatus.adminPreview ? (
    <button
      type="button"
      onClick={() => navigateToSection(Section.CMR)}
      className="fixed bottom-5 left-5 z-[130] flex items-center gap-3 rounded-full bg-black/90 backdrop-blur px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white shadow-2xl border border-amber-400/40 hover:border-amber-300 transition-colors"
      title={t.maintenance.previewTitle}
    >
      <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
      {t.maintenance.previewBadge}
    </button>
  ) : null;

  if (activeSection === Section.RESERVATIONS && reservationDetailId) {
    const canCancel = reservationDetail?.status === 'PENDING' || reservationDetail?.status === 'CONFIRMED';
    return (
      <div className="min-h-screen bg-[#fbfbfb] text-black font-sans selection:bg-[#4a5d23] flex flex-col">
        <Navbar currentSection={activeSection} onNavigate={navigateToSection} isLightBackground={true} />
        <main className="flex-grow pt-40 pb-24 px-6">
          <div className="max-w-3xl mx-auto">
            <button
              onClick={() => {
                window.history.pushState({}, '', '/reservas');
                setReservationDetailId(null);
                setActiveSection(Section.RESERVATIONS);
              }}
              className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-black transition-colors"
            >
              {t.reservationDetail.back}
            </button>

            <div className="relative mt-6 bg-white border border-gray-200 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)] p-8 md:p-10">
              <div className="absolute top-0 left-0 w-full h-1 bg-[#4a5d23]"></div>
              <div className="text-xs uppercase tracking-widest text-gray-400 font-bold">{t.reservationDetail.label}</div>
              <div className="mt-2 text-2xl font-black text-gray-900">{reservationDetail?.id ?? ""}</div>

              {isLoadingReservationDetail && (
                <div className="mt-6 text-gray-600 italic">{t.reservationDetail.loading}</div>
              )}

              {reservationDetailError && (
                <div className="mt-6 border border-red-200 bg-red-50 text-red-700 p-4 text-sm">{reservationDetailError}</div>
              )}

              {reservationDetail && (
                <div className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-gray-200 rounded p-4">
                      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.status}</div>
                      <div className="mt-2">
                        <span className={`inline-block px-3 py-1 text-[10px] font-black uppercase tracking-widest ${
                          reservationDetail.status === 'CONFIRMED' ? 'bg-[#4a5d23]/10 text-[#4a5d23]'
                            : reservationDetail.status === 'PENDING' ? 'bg-amber-100 text-amber-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {translateValue(t.reservationDetail.statuses, reservationDetail.status)}
                        </span>
                      </div>
                    </div>
                    <div className="border border-gray-200 rounded p-4">
                      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.dateTime}</div>
                      <div className="mt-1 font-bold text-gray-900">
                        {reservationDetail.date} <span className="text-gray-400">|</span> {reservationDetail.time}
                      </div>
                    </div>
                    <div className="border border-gray-200 rounded p-4">
                      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.guests}</div>
                      <div className="mt-1 font-bold text-gray-900">{reservationDetail.partySize}</div>
                    </div>
                    <div className="border border-gray-200 rounded p-4">
                      <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.created}</div>
                      <div className="mt-1 font-bold text-gray-900">{(() => { const d = new Date(reservationDetail.createdAt); return isNaN(d.getTime()) ? reservationDetail.createdAt : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }); })()}</div>
                    </div>
                  </div>

                  <div className="border border-gray-200 rounded p-4">
                    <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.customer}</div>
                    <div className="mt-2 text-gray-900 font-bold">{reservationDetail.customer?.name || '—'}</div>
                    <div className="mt-1 text-sm text-gray-600">
                      {reservationDetail.customer?.email || '—'}
                      {reservationDetail.customer?.phone ? (
                        <>
                          <span className="text-gray-400"> · </span>
                          {reservationDetail.customer.phone}
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="border border-gray-200 rounded p-4">
                    <div className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">{t.reservationDetail.notes}</div>
                    <div className="mt-2 text-sm text-gray-700 italic">{reservationDetail.notes || '—'}</div>
                  </div>

                  <div className="pt-2">
                    <div className="text-xs uppercase tracking-widest text-gray-400 font-bold">{t.reservationDetail.cancelTitle}</div>
                    <div className="text-sm text-gray-600">{t.reservationDetail.cancelHint}</div>

                    <form
                      className="mt-4 space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!reservationDetailId) return;
                        if (!canCancel) return;
                        if (!cancelReason.trim()) {
                          setCancelReservationMessage(t.reservationDetail.reasonRequired);
                          return;
                        }
                        try {
                          setIsCancellingReservation(true);
                          setCancelReservationMessage('');
                          await backendApi.cancelReservation(reservationDetailId, cancelReason.trim());
                          const res = await backendApi.getReservation(reservationDetailId);
                          setReservationDetail(res);
                          setCancelReservationMessage(t.reservationDetail.cancelled);
                        } catch {
                          setCancelReservationMessage(t.reservationDetail.cancelError);
                        } finally {
                          setIsCancellingReservation(false);
                        }
                      }}
                    >
                      <textarea
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={t.reservationDetail.cancelPlaceholder}
                        className="field min-h-[120px] resize-y"
                        disabled={!canCancel || isCancellingReservation}
                      />
                      <button
                        type="submit"
                        disabled={!canCancel || isCancellingReservation}
                        className="w-full bg-black text-white py-4 uppercase font-black tracking-widest hover:bg-gray-800 transition-all disabled:opacity-40"
                      >
                        {isCancellingReservation ? t.reservationDetail.cancelling : t.reservationDetail.cancelButton}
                      </button>
                      {cancelReservationMessage && (
                        <div className="text-sm text-gray-600">{cancelReservationMessage}</div>
                      )}
                      {!canCancel && (
                        <div className="text-sm text-gray-500 italic">{t.reservationDetail.cannotCancel}</div>
                      )}
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
        <CookieBanner onNavigate={navigateToSection} />
        {maintenancePreviewBadge}
      </div>
    );
  }

  const isLightBackground = activeSection !== Section.HOME;

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-black font-sans selection:bg-[#4a5d23] flex flex-col">
      <Navbar currentSection={activeSection} onNavigate={navigateToSection} isLightBackground={isLightBackground} />
      <h1 className="sr-only">{seoFor(lang, activeSection).title}</h1>
      <main className="flex-grow">
        {activeSection === Section.HOME && (
          <div className="animate-in fade-in duration-1000">
            <section className="relative h-screen flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 z-0">
                {isConfigResolved && isCoversResolved ? (
                  <HeroBackground
                    images={covers.map((c) => c.url)}
                    fallbackUrl={homeHeroImageUrl ? homeHeroImageUrl : defaultHomeHeroImageUrl}
                    alt={t.home.heroImageAlt}
                  />
                ) : (
                  <div className="w-full h-full bg-black"></div>
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/30 to-black"></div>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.65)_100%)]"></div>
              </div>
              <div className="relative z-10 text-center px-4 max-w-6xl mx-auto flex flex-col items-center">
                <h2 className="text-sm md:text-base uppercase tracking-[0.6em] mb-8 text-white/70 font-light animate-in slide-in-from-top duration-1000">{t.home.tagline}</h2>
                <div className="mb-14 w-full animate-in zoom-in duration-1000 delay-200">
                  <Logo className="drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)] scale-110 md:scale-150" />
                </div>
                <p className="font-serif text-2xl md:text-4xl max-w-3xl mx-auto mb-14 text-white/90 leading-snug italic animate-in fade-in duration-1000 delay-500">
                  {t.home.quote}
                </p>
                <div className="flex flex-col md:flex-row gap-8 justify-center animate-in slide-in-from-bottom duration-1000 delay-700">
                  {isReservationsEnabled && (
                    <button
                      onClick={() => navigateToSection(Section.RESERVATIONS)}
                      className="group relative overflow-hidden border-2 border-white text-white px-12 py-5 uppercase tracking-widest text-sm font-bold transition-all duration-300 hover:text-black"
                    >
                      <span className="relative z-10">{t.home.ctaReserve}</span>
                      <div className="absolute inset-0 bg-white translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                    </button>
                  )}
                  <button onClick={() => navigateToSection(Section.MENU)} className="bg-[#4a5d23] hover:bg-[#5b722d] text-white px-12 py-5 uppercase tracking-widest text-sm font-bold transition-all duration-300 shadow-xl hover:shadow-[#4a5d23]/20">
                    {t.home.ctaMenu}
                  </button>
                </div>

              </div>
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-3 text-white/50">
                <span className="text-[9px] uppercase tracking-[0.5em]">{t.home.scrollCue}</span>
                <span className="scroll-cue relative block h-12 w-px overflow-hidden bg-white/15"></span>
              </div>
            </section>
            
            <section className="py-32 px-6 bg-[#fbfbfb] text-black">
              <div className="max-w-4xl mx-auto text-center">
                <div className="w-16 h-[2px] bg-[#4a5d23] mx-auto mb-12"></div>
                <h2 className="text-4xl md:text-6xl font-black uppercase mb-10 tracking-tighter">A RIALA TABERNA</h2>
                <p className="font-serif text-gray-700 max-w-2xl mx-auto italic text-2xl leading-relaxed mb-14">
                  {t.home.intro}
                </p>

                {scheduleText ? (
                  <div className="relative max-w-xl mx-auto mb-20 border border-gray-200 bg-white p-10 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.25)]">
                    <div className="absolute -top-px left-1/2 -translate-x-1/2 h-[3px] w-20 bg-[#4a5d23]"></div>
                    <div className="text-[#4a5d23] font-bold tracking-[0.4em] text-xs uppercase mb-4">{t.home.schedule}</div>
                    <div className="text-gray-800 text-base md:text-lg whitespace-pre-line leading-relaxed font-semibold">
                      {scheduleText.replace(/\s*\|\s*/g, '\n')}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-200 border border-gray-200 text-left">
                  {[
                    { n: '01', title: t.home.pillarFoodTitle, d: t.home.pillarFoodText },
                    { n: '02', title: t.home.pillarWineTitle, d: t.home.pillarWineText },
                    { n: '03', title: t.home.pillarCultureTitle, d: t.home.pillarCultureText },
                  ].map((p) => (
                    <div key={p.n} className="group bg-[#fbfbfb] p-10 transition-colors duration-500 hover:bg-white">
                      <div className="font-serif italic text-4xl text-[#4a5d23]/40 mb-6 transition-colors group-hover:text-[#4a5d23]">{p.n}</div>
                      <h3 className="text-black font-black uppercase tracking-[0.3em] text-xs mb-4">{p.title}</h3>
                      <p className="text-sm text-gray-600 leading-relaxed">{p.d}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="grain py-28 px-6 bg-[#0d0f0a] text-white">
              <div className="relative max-w-5xl mx-auto text-center">
                <div className="font-serif text-7xl leading-none text-[#8aa64a]/60 mb-4">“</div>
                <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight leading-tight">
                  {t.home.statement}
                </h2>
              </div>
            </section>

            <UpcomingEventsSection
              events={localizedEvents}
              categoryLabel={categoryLabel}
              onEventClick={(ev) => setSelectedEvent(ev)}
              onSeeAll={() => navigateToSection(Section.EVENTS)}
            />
          </div>
        )}

        {activeSection === Section.EVENTS && (
          <div className="pt-40 pb-32 px-6 md:px-12 bg-[#fbfbfb] min-h-screen text-black">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-8">
                <div>
                  <h2 className="text-6xl md:text-8xl font-black mb-4 uppercase tracking-tighter">{t.events.title}</h2>
                  <p className="text-[#4a5d23] font-bold tracking-[0.3em] text-sm uppercase">{t.events.subtitle}</p>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar">
                  {eventFilterOptions.map(cat => (
                    <button 
                      key={cat} 
                      onClick={() => setEventFilter(cat)}
                      className={`px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border ${
                        eventFilter === cat ? 'bg-[#4a5d23] border-[#4a5d23] text-white' : 'border-gray-200 text-gray-500 hover:text-black hover:border-black'
                      }`}
                    >
                      {cat === 'Todos' ? t.common.all : categoryLabel(cat)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
                {filteredEvents.map(event => (
                  <div 
                    key={event.id} 
                    className="group bg-white border border-gray-200 overflow-hidden cursor-pointer transition-all duration-500 hover:border-[#4a5d23]/50 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.35)]" 
                    onClick={() => setSelectedEvent(event)}
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <img src={event.image} alt={event.title} className="w-full h-full object-cover grayscale transition-all duration-700 group-hover:grayscale-0 group-hover:scale-110" />
                    </div>
                    <div className="p-8">
                      <div className="flex justify-between items-center mb-6">
                        <span className="text-[10px] bg-[#4a5d23]/10 text-[#4a5d23] px-2.5 py-1 uppercase font-black tracking-widest">{categoryLabel(event.category)}</span>
                        <span className="text-[#4a5d23] font-bold text-xs uppercase tracking-widest">{event.date}</span>
                      </div>
                      <h3 className="text-2xl font-bold uppercase tracking-tight mb-4 group-hover:text-[#4a5d23] transition-colors">{event.title}</h3>
                      <p className="text-gray-500 text-sm line-clamp-2 italic">{event.description}</p>
                      <div className="mt-8 pt-6 border-t border-gray-200 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-black/50">
                        <span>{event.time}</span>
                        <span className="group-hover:text-black transition-colors">{t.common.seeMore}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {filteredEvents.length === 0 && (
                <div className="border border-dashed border-gray-300 py-24 text-center">
                  <p className="font-serif italic text-2xl text-gray-500">{t.events.empty}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === Section.GALLERY && (
          <div className="pt-40 pb-32 bg-[#fbfbfb] min-h-screen text-black">
            <GallerySection gallery={gallery} isLoading={isGalleryLoading} />
          </div>
        )}

        {activeSection === Section.MENU && (
          <div className="pt-40 pb-32 bg-white min-h-screen">
            <MenuSection
              foodItems={foodMenu}
              wineItems={wineMenu}
              foodCategoryOrder={foodCategoryOrder}
              wineCategoryOrder={wineCategoryOrder}
              categoryLabel={menuTagLabel}
              kitchenHours={kitchenHoursText}
            />
          </div>
        )}
        
        {activeSection === Section.RESERVATIONS && (
          <div className="pt-40 pb-32 px-6 bg-[#fbfbfb] min-h-screen flex items-center text-black">
             <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
               <div>
                  <h2 className="text-6xl md:text-7xl font-black mb-8 uppercase tracking-tighter leading-none">{t.reservations.titleStart} <span className="text-[#4a5d23]">{t.reservations.titleHighlight}</span></h2>
                  <p className="text-xl text-gray-600 italic mb-12">{t.reservations.groupsNote}</p>
                  <div className="space-y-4 text-gray-600">
                    <p className="flex items-center gap-4"><span className="w-8 h-[1px] bg-[#4a5d23]"></span> {t.reservations.phone} {contactPhone || '+34 XXX XX XX XX'}</p>
                    <p className="flex items-center gap-4"><span className="w-8 h-[1px] bg-[#4a5d23]"></span> {t.reservations.mail}: {contactMail || 'xxxxxxxxxx'}</p>
                    {(addressText || mapsUrl) && (
                      <p className="flex items-center gap-4"><span className="w-8 h-[1px] bg-[#4a5d23]"></span> <AddressLink address={addressText} mapsUrl={mapsUrl} className="hover:text-black" /></p>
                    )}
                  </div>
                  {kitchenHoursText && (
                    <div className="mt-10 border-l-2 border-[#4a5d23] pl-5" data-testid="kitchen-hours-reservations">
                      <div className="text-[#4a5d23] text-[10px] font-bold uppercase tracking-[0.4em] mb-2">{t.menu.kitchenHours}</div>
                      <div className="text-gray-700 whitespace-pre-line leading-relaxed font-semibold">{kitchenHoursText.replace(/\s*\|\s*/g, '\n')}</div>
                    </div>
                  )}
               </div>
              <div className="bg-white p-10 border border-gray-200 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-[#4a5d23]"></div>

                  {!isReservationsEnabled && (
                    <div className="mb-8 border border-gray-200 bg-[#fbfbfb] p-6">
                      <div className="text-[#4a5d23] text-xs font-bold uppercase tracking-[0.4em] mb-3">{t.reservations.disabledTitle}</div>
                      <p className="text-gray-600 text-sm italic leading-relaxed">
                        {t.reservations.disabledText}
                      </p>
                    </div>
                  )}

                  <form className="space-y-6" onSubmit={handleReservationSubmit}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="field-label">{t.reservations.date}</label>
                          <input type="date" required value={formDate} onChange={e => setFormDate(e.target.value)} className="field" disabled={!isReservationsEnabled || isSubmittingReservation} />
                        </div>
                        <div className="space-y-2">
                          <label className="field-label">{t.reservations.time}</label>
                          <select required value={formTime} onChange={(e) => {
                            const val = e.target.value;
                            setFormTime(val);
                            const slot = availabilitySlots.find((s) => s.time === val);
                            if (slot && !slot.available) {
                              window.alert(slotReasonText(slot.reason));
                            }
                          }} className="field" disabled={!isReservationsEnabled || isSubmittingReservation || !formDate || isLoadingAvailability || availabilitySlots.length === 0}>
                              <option value="">{formDate ? (isLoadingAvailability ? t.common.loading : (availabilitySlots.length > 0 ? t.reservations.choose : t.reservations.unavailable)) : '—'}</option>
                              {availabilitySlots.map(s => <option key={s.time} value={s.time}>{s.time}</option>)}
                          </select>
                          {(() => {
                            const slot = availabilitySlots.find(s => s.time === formTime);
                            if (slot && !slot.available && slot.reason) {
                              return <div className="mt-2 text-red-600 text-xs font-bold uppercase tracking-wide">{slotReasonText(slot.reason)}</div>;
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="field-label">{t.reservations.guests}</label>
                          <input type="number" min={partyLimits.min} max={partyLimits.max} required value={formGuests} onChange={e => setFormGuests(parseInt(e.target.value))} className="field" disabled={!isReservationsEnabled || isSubmittingReservation} data-testid="guests-input" />
                          <p className="text-xs text-gray-400" data-testid="guests-hint">{format(t.reservations.guestsHint, { min: partyLimits.min, max: partyLimits.max })}</p>
                        </div>
                        <div className="space-y-2">
                          <label className="field-label">{t.reservations.name}</label>
                          <input type="text" placeholder={t.reservations.namePlaceholder} required value={formName} onChange={e => setFormName(e.target.value)} className="field" disabled={!isReservationsEnabled || isSubmittingReservation} />
                        </div>
                      </div>
                      <input type="email" placeholder={t.reservations.emailPlaceholder} required value={formEmail} onChange={e => setFormEmail(e.target.value)} className="field" disabled={!isReservationsEnabled || isSubmittingReservation} />
                      <input type="tel" placeholder={t.reservations.phonePlaceholder} value={formPhone} onChange={e => setFormPhone(e.target.value)} className="field" disabled={!isReservationsEnabled || isSubmittingReservation} />
                      <textarea placeholder={t.reservations.commentsPlaceholder} value={formObservations} onChange={e => setFormObservations(e.target.value)} className="field min-h-[120px] resize-y" disabled={!isReservationsEnabled || isSubmittingReservation} />
                      <button type="submit" className="w-full bg-[#4a5d23] text-white py-5 uppercase font-black tracking-widest hover:bg-[#5b722d] transition-all shadow-xl disabled:opacity-30 disabled:hover:bg-[#4a5d23]" disabled={!isReservationsEnabled || isSubmittingReservation}>
                        {isSubmittingReservation ? t.common.sending : t.reservations.submit}
                      </button>
                      {isSubmittingReservation && (
                        <div className="text-center text-sm text-gray-600 italic">
                          {t.reservations.submitting}
                        </div>
                      )}
                      {formError && (
                        <div className="border border-red-200 bg-red-50 text-red-700 p-4 text-sm">
                          {formError}
                        </div>
                      )}
                  </form>
                  {formSuccess && <p className="mt-6 border border-[#4a5d23]/30 bg-[#4a5d23]/5 text-[#4a5d23] p-4 text-center font-bold animate-in fade-in slide-in-from-top-2">{t.reservations.success}</p>}
               </div>
             </div>
          </div>
        )}

        {activeSection === Section.PROJECTS && <div className="pt-40 pb-32 px-6 bg-[#fbfbfb] min-h-screen text-black"><ProjectSection onSubmit={handleProposalSubmit} /></div>}
        
        {activeSection === Section.CAREERS && (
          <div className="pt-40 pb-32 px-6 bg-white text-black min-h-screen flex flex-col items-center justify-center text-center">
            <h2 className="text-6xl md:text-8xl font-black uppercase mb-8 tracking-tighter">{t.careers.title}</h2>
            <p className="text-2xl max-w-2xl italic text-gray-600 leading-relaxed mb-12">{t.careers.text}</p>
            <a href="mailto:info@ariala.gal" className="bg-[#4a5d23] text-white px-12 py-5 uppercase font-bold tracking-widest hover:bg-[#5b722d] transition-all shadow-xl">{t.careers.cta}</a>
          </div>
        )}
        
        {(activeSection === Section.LEGAL || activeSection === Section.PRIVACY || activeSection === Section.COOKIES) && <div className="pt-32 min-h-screen bg-[#fbfbfb] text-black"><LegalSection activeTab={activeSection} /></div>}
      </main>

      <footer className="grain bg-[#0d0f0a] text-white/50 pt-24 pb-12 px-6">
        <div className="relative max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-16 mb-20">
            <div className="md:col-span-2">
              <div className="text-white font-black text-2xl uppercase tracking-[0.15em] mb-6">A RIALA <span className="font-light text-[#8aa64a]">TABERNA</span></div>
              {(contactPhone || (contactMail && contactMail.length > 1) || addressText || mapsUrl) && (
                <div className="mt-6 space-y-2 text-sm">
                  {(addressText || mapsUrl) && <div><AddressLink address={addressText} mapsUrl={mapsUrl} className="hover:text-white transition-colors" /></div>}
                  {contactPhone && <a href={`tel:${contactPhone.replace(/\s+/g, '')}`} className="block hover:text-white transition-colors">{contactPhone}</a>}
                  {contactMail && contactMail.length > 1 && <a href={`mailto:${contactMail}`} className="block hover:text-white transition-colors">{contactMail}</a>}
                </div>
              )}
            </div>
            <div className="space-y-4 text-sm">
              <h4 className="text-white text-[10px] font-bold uppercase tracking-[0.3em] mb-6">{t.footer.navigation}</h4>
              {nav.items.filter((i) => i.id !== Section.HOME && i.id !== Section.CAREERS).map((i) => (
                <button key={i.key} onClick={() => navigateToSection(i.id)} className="block hover:text-white transition-colors">{i.label}</button>
              ))}
            </div>
            <div className="space-y-4 text-sm">
              <h4 className="text-white text-[10px] font-bold uppercase tracking-[0.3em] mb-6">{t.footer.legal}</h4>
              <button onClick={() => navigateToSection(Section.LEGAL)} className="block hover:text-white transition-colors">{t.footer.legalNotice}</button>
              <button onClick={() => navigateToSection(Section.PRIVACY)} className="block hover:text-white transition-colors">{t.footer.privacy}</button>
              <button onClick={() => navigateToSection(Section.COOKIES)} className="block hover:text-white transition-colors">{t.footer.cookies}</button>
            </div>
          </div>
          <div className="pt-10 border-t border-white/10 text-[10px] font-bold uppercase tracking-[0.2em]">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-full md:w-auto md:flex-1 flex justify-center md:justify-start">
              </div>
              <p className="w-full md:w-auto md:flex-1 text-center">&copy; {new Date().getFullYear()} A Riala Taberna. {t.common.allRightsReserved}</p>
              <div className="w-full md:w-auto md:flex-1 flex justify-center md:justify-end">
                <div className="flex items-center gap-8">
                  <LanguageSwitcher tone="light" />
                  <a href="https://instagram.com/arialataberna" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Instagram ↗</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>
      <CookieBanner onNavigate={navigateToSection} />
      {maintenancePreviewBadge}

      {selectedEvent && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setSelectedEvent(null)}></div>
            <div className="relative bg-white border border-gray-200 max-w-5xl w-full max-h-[90vh] overflow-y-auto flex flex-col md:flex-row shadow-2xl animate-in zoom-in-95 duration-300">
                <button type="button" onClick={() => setSelectedEvent(null)} aria-label={t.common.close} className="absolute top-4 right-4 z-10 h-10 w-10 flex items-center justify-center bg-white/90 text-black text-xl hover:bg-black hover:text-white transition-colors">×</button>
                <div className="md:w-1/2 aspect-square md:aspect-auto"><img src={selectedEvent.image} alt="" className="w-full h-full object-cover grayscale" /></div>
                <div className="md:w-1/2 p-12 flex flex-col justify-center">
                    <span className="text-[#4a5d23] font-bold text-xs uppercase tracking-[0.4em] mb-4 block">{categoryLabel(selectedEvent.category)}</span>
                    <h2 className="text-5xl font-black mb-8 uppercase tracking-tighter leading-none">{selectedEvent.title}</h2>
                    <div className="flex gap-8 mb-10 text-xs font-bold uppercase tracking-widest text-black/60">
                      <div className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#4a5d23]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {selectedEvent.date}
                      </div>
                      <div className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#4a5d23]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {selectedEvent.time}
                      </div>
                    </div>
                    <p className="font-serif text-gray-700 mb-12 italic text-xl leading-relaxed whitespace-pre-line">{selectedEvent.description}</p>
                    <button onClick={() => setSelectedEvent(null)} className="w-full bg-[#4a5d23] text-white py-5 uppercase font-black tracking-widest hover:bg-[#5b722d] transition-all shadow-xl">{t.events.closeDetail}</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;
