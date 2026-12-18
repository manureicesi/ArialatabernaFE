import React from 'react';
import { useI18n } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import AddressLink from './AddressLink';

interface MaintenancePageProps {
  message?: string | null;
  contactPhone?: string;
  contactMail?: string;
  address?: string;
  mapsUrl?: string;
  onAdminAccess: () => void;
}

const MaintenancePage: React.FC<MaintenancePageProps> = ({ message, contactPhone, contactMail, address, mapsUrl, onAdminAccess }) => {
  const { t } = useI18n();
  const mail = contactMail && contactMail.includes('@') && contactMail.length > 1 ? contactMail : '';

  return (
    <div className="min-h-screen bg-[#0d0f0a] text-white grain relative overflow-hidden flex flex-col">
      <div className="absolute -top-48 left-1/2 -translate-x-1/2 w-[760px] h-[760px] rounded-full bg-[#4a5d23]/20 blur-3xl pointer-events-none" />

      <main className="relative flex-1 flex items-center justify-center px-6 py-24">
        <div className="max-w-2xl text-center animate-in fade-in slide-in-from-bottom-4">
          <div className="text-[10px] uppercase tracking-[0.6em] text-[#8aa64a] mb-10">{t.maintenance.place}</div>
          <h1 className="text-5xl md:text-7xl font-black tracking-[0.12em] leading-none">A RIALA</h1>
          <div className="mx-auto my-6 h-[2px] w-24 bg-[#4a5d23]" />
          <div className="text-sm md:text-base tracking-[0.6em] text-white/60 font-light">TABERNA</div>

          <p className="font-serif italic text-2xl md:text-3xl text-white/85 mt-16 leading-relaxed">
            {message?.trim() || t.maintenance.defaultMessage}
          </p>

          {(contactPhone || mail || address || mapsUrl) && (
            <div className="mt-14 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-10 text-xs uppercase tracking-[0.3em] text-white/50">
              {(address || mapsUrl) && (
                <AddressLink address={address ?? ''} mapsUrl={mapsUrl} className="normal-case tracking-[0.15em] hover:text-white transition-colors" />
              )}
              {contactPhone && (
                <a href={`tel:${contactPhone.replace(/\s+/g, '')}`} className="hover:text-white transition-colors">
                  {contactPhone}
                </a>
              )}
              {mail && (
                <a href={`mailto:${mail}`} className="hover:text-white transition-colors normal-case tracking-[0.15em]">
                  {mail}
                </a>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="relative px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] uppercase tracking-[0.3em] text-white/30">
        <a href="https://instagram.com/arialataberna" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
          Instagram
        </a>
        <span>&copy; {new Date().getFullYear()} A Riala Taberna</span>
        <div className="flex items-center gap-6">
          <LanguageSwitcher tone="light" />
          <button type="button" onClick={onAdminAccess} className="hover:text-white transition-colors">
            {t.footer.admin}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default MaintenancePage;
