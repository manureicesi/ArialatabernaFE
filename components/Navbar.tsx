import React, { useState, useEffect } from 'react';
import { Section } from '../types';
import { COLORS } from '../constants';
import { useI18n } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';

interface NavbarProps {
  currentSection: Section;
  onNavigate: (section: Section) => void;
  isLightBackground?: boolean;
}

const Navbar: React.FC<NavbarProps> = ({ currentSection, onNavigate, isLightBackground = false }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = [
    { label: t.nav.home, id: Section.HOME },
    { label: t.nav.events, id: Section.EVENTS },
    { label: t.nav.gallery, id: Section.GALLERY },
    { label: t.nav.menu, id: Section.MENU },
    { label: t.nav.reservations, id: Section.RESERVATIONS },
    { label: t.nav.projects, id: Section.PROJECTS },
    { label: t.nav.careers, id: Section.CAREERS },
  ];

  const isHome = currentSection === Section.HOME;

  // Determine colors based on scroll and page theme
  const useDarkText = isScrolled ? (isLightBackground || isHome) : isLightBackground;
  const textColorClass = useDarkText ? 'text-black' : 'text-white';
  const logoColorClass = useDarkText ? 'text-black' : 'text-white';

  const containerClassName = `fixed top-0 w-full z-40 transition-all duration-300 ease-in-out px-6 md:px-12 py-4 ${
    isScrolled
      ? useDarkText
        ? 'bg-white/90 backdrop-blur-md shadow-lg py-3'
        : 'bg-black/90 backdrop-blur-md shadow-lg py-3'
      : 'bg-transparent py-6'
  }`;

  return (
    <nav 
      className={containerClassName}
    >
      <div className="flex justify-between items-center max-w-7xl mx-auto">
        <div 
          className={`text-2xl font-bold tracking-[0.2em] whitespace-nowrap cursor-pointer transition-colors duration-300 ${logoColorClass}`}
          onClick={() => {
            onNavigate(Section.HOME);
            setMobileMenuOpen(false);
          }}
        >
          A RIALA
          <span className="font-normal" style={{color: COLORS.mossGreen}}> TABERNA</span>
        </div>

        {/* Desktop Menu */}
        <div className="hidden xl:flex items-center gap-7">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`text-sm uppercase tracking-widest whitespace-nowrap hover:text-[#4a5d23] transition-colors relative group ${
                currentSection === item.id ? 'text-[#4a5d23]' : textColorClass
              }`}
            >
              {item.label}
              <span className={`absolute -bottom-1 left-0 w-0 h-[1px] bg-[#4a5d23] transition-all duration-300 group-hover:w-full ${currentSection === item.id ? 'w-full' : ''}`}></span>
            </button>
          ))}
          <LanguageSwitcher tone={useDarkText ? 'dark' : 'light'} className={`ml-2 pl-6 border-l ${useDarkText ? 'border-black/15' : 'border-white/20'}`} />
        </div>

        {/* Mobile Menu Toggle */}
        <div className="xl:hidden flex items-center gap-5">
        <LanguageSwitcher tone={useDarkText ? 'dark' : 'light'} className="hidden sm:flex" />
        <button 
          className={`transition-colors duration-300 ${textColorClass}`}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
          aria-expanded={mobileMenuOpen}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            )}
          </svg>
        </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className={`xl:hidden absolute top-full left-0 w-full border-t p-6 flex flex-col gap-5 shadow-xl animate-in fade-in slide-in-from-top-2 ${useDarkText ? 'bg-white border-gray-200' : 'bg-black border-gray-800'}`}>
           {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              className={`text-left text-lg uppercase tracking-widest ${
                currentSection === item.id ? 'text-[#4a5d23]' : useDarkText ? 'text-black' : 'text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          <LanguageSwitcher tone={useDarkText ? 'dark' : 'light'} className={`sm:hidden pt-4 border-t text-sm ${useDarkText ? 'border-gray-200' : 'border-gray-800'}`} />
        </div>
      )}
    </nav>
  );
};

export default Navbar;