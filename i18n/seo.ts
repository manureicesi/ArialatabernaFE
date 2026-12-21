import type { Lang } from './translations';
import { Section } from '../types';

/** Título (≤60 car.) e descrición (≤155 car.) de cada páxina para buscadores e redes sociais, por idioma. */
type Entry = { title: string; description: string };

const BRAND = 'A Riala Taberna';

const seo: Record<Lang, Partial<Record<Section, Entry>> & { default: Entry }> = {
  gl: {
    default: { title: `${BRAND} · Zona dos Viños, A Estrada`, description: 'A Riala Taberna: gastronomía, cultura e viños no corazón da Estrada. Consulta a carta, a axenda cultural e reserva a túa mesa.' },
    [Section.EVENTS]: { title: `Axenda cultural · ${BRAND}`, description: 'Concertos, catas, presentacións e actividades culturais na Riala Taberna, na Zona dos Viños da Estrada. Mira os próximos eventos.' },
    [Section.GALLERY]: { title: `Galería de fotos · ${BRAND}`, description: 'Fotos do local, dos pratos, dos viños e dos eventos da Riala Taberna, na Estrada (Pontevedra).' },
    [Section.MENU]: { title: `Carta de cociña e viños · ${BRAND}`, description: 'Descubre a carta da Riala Taberna: cociña de produto, racións e unha selección de viños para tomar na Estrada.' },
    [Section.RESERVATIONS]: { title: `Reservar mesa · ${BRAND}`, description: 'Reserva mesa na Riala Taberna en poucos pasos. Consulta horarios e dispoñibilidade na Zona dos Viños, A Estrada.' },
    [Section.PROJECTS]: { title: `Proxectos culturais · ${BRAND}`, description: 'Propón un proxecto, exposición ou actividade cultural para a Riala Taberna, un espazo de encontro na Estrada.' },
    [Section.CAREERS]: { title: `Traballa con nós · ${BRAND}`, description: 'Únete ao equipo da Riala Taberna. Envíanos a túa candidatura.' },
    [Section.LEGAL]: { title: `Aviso legal · ${BRAND}`, description: 'Aviso legal da Riala Taberna.' },
    [Section.PRIVACY]: { title: `Política de privacidade · ${BRAND}`, description: 'Política de privacidade da Riala Taberna.' },
    [Section.COOKIES]: { title: `Política de cookies · ${BRAND}`, description: 'Política de cookies da Riala Taberna.' },
  },
  es: {
    default: { title: `${BRAND} · Zona dos Viños, A Estrada`, description: 'A Riala Taberna: gastronomía, cultura y vinos en el corazón de A Estrada. Consulta la carta, la agenda cultural y reserva tu mesa.' },
    [Section.EVENTS]: { title: `Agenda cultural · ${BRAND}`, description: 'Conciertos, catas, presentaciones y actividades culturales en la Riala Taberna, en la Zona dos Viños de A Estrada. Mira los próximos eventos.' },
    [Section.GALLERY]: { title: `Galería de fotos · ${BRAND}`, description: 'Fotos del local, de los platos, de los vinos y de los eventos de la Riala Taberna, en A Estrada (Pontevedra).' },
    [Section.MENU]: { title: `Carta de cocina y vinos · ${BRAND}`, description: 'Descubre la carta de la Riala Taberna: cocina de producto, raciones y una selección de vinos en A Estrada.' },
    [Section.RESERVATIONS]: { title: `Reservar mesa · ${BRAND}`, description: 'Reserva mesa en la Riala Taberna en pocos pasos. Consulta horarios y disponibilidad en la Zona dos Viños, A Estrada.' },
    [Section.PROJECTS]: { title: `Proyectos culturales · ${BRAND}`, description: 'Propón un proyecto, exposición o actividad cultural para la Riala Taberna, un espacio de encuentro en A Estrada.' },
    [Section.CAREERS]: { title: `Trabaja con nosotros · ${BRAND}`, description: 'Únete al equipo de la Riala Taberna. Envíanos tu candidatura.' },
    [Section.LEGAL]: { title: `Aviso legal · ${BRAND}`, description: 'Aviso legal de la Riala Taberna.' },
    [Section.PRIVACY]: { title: `Política de privacidad · ${BRAND}`, description: 'Política de privacidad de la Riala Taberna.' },
    [Section.COOKIES]: { title: `Política de cookies · ${BRAND}`, description: 'Política de cookies de la Riala Taberna.' },
  },
  en: {
    default: { title: `${BRAND} · Zona dos Viños, A Estrada`, description: 'A Riala Taberna: food, culture and wine in the heart of A Estrada (Galicia). See the menu, the cultural agenda and book a table.' },
    [Section.EVENTS]: { title: `Cultural agenda · ${BRAND}`, description: 'Concerts, tastings, presentations and cultural activities at Riala Taberna, in the Zona dos Viños of A Estrada. See upcoming events.' },
    [Section.GALLERY]: { title: `Photo gallery · ${BRAND}`, description: 'Photos of the venue, the dishes, the wines and the events at Riala Taberna, in A Estrada (Pontevedra).' },
    [Section.MENU]: { title: `Food and wine menu · ${BRAND}`, description: 'Discover the Riala Taberna menu: quality local produce, tapas to share and a wine selection in A Estrada.' },
    [Section.RESERVATIONS]: { title: `Book a table · ${BRAND}`, description: 'Book a table at Riala Taberna in a few steps. Check opening hours and availability in the Zona dos Viños, A Estrada.' },
    [Section.PROJECTS]: { title: `Cultural projects · ${BRAND}`, description: 'Suggest a project, exhibition or cultural activity for Riala Taberna, a meeting place in A Estrada.' },
    [Section.CAREERS]: { title: `Work with us · ${BRAND}`, description: 'Join the Riala Taberna team. Send us your application.' },
    [Section.LEGAL]: { title: `Legal notice · ${BRAND}`, description: 'Legal notice of Riala Taberna.' },
    [Section.PRIVACY]: { title: `Privacy policy · ${BRAND}`, description: 'Privacy policy of Riala Taberna.' },
    [Section.COOKIES]: { title: `Cookie policy · ${BRAND}`, description: 'Cookie policy of Riala Taberna.' },
  },
};

export const seoFor = (lang: Lang, section: Section): Entry => seo[lang][section] ?? seo[lang].default;

/** Seccións que non convén indexar. */
export const NOINDEX_SECTIONS: Section[] = [Section.CMR];
