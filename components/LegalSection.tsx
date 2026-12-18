import React from 'react';
import { Section } from '../types';
import { LegalBlock } from '../i18n/translations';
import { RichText, useI18n } from '../i18n/LanguageContext';

interface LegalSectionProps {
  activeTab: Section;
}

const LegalSection: React.FC<LegalSectionProps> = ({ activeTab }) => {
  const { t } = useI18n();

  const renderBlocks = (title: string, blocks: LegalBlock[]) => (
    <div className="space-y-6 text-gray-600 leading-relaxed">
      <h2 className="text-3xl font-bold text-black mb-8 uppercase">{title}</h2>
      {blocks.map((b, i) => (
        <React.Fragment key={i}>
          {b.h && <h3 className="text-xl font-bold text-black mt-6">{b.h}</h3>}
          {b.p && <p><RichText text={b.p} /></p>}
          {b.ul && (
            <ul className="list-disc list-inside ml-4 space-y-2">
              {b.ul.map((li, j) => <li key={j}><RichText text={li} /></li>)}
            </ul>
          )}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto py-12 animate-in fade-in duration-500">
      <div className="bg-white p-8 md:p-12 rounded-sm border border-gray-200 shadow-xl">
        {activeTab === Section.LEGAL && renderBlocks(t.legal.noticeTitle, t.legal.notice)}
        {activeTab === Section.PRIVACY && renderBlocks(t.legal.privacyTitle, t.legal.privacy)}
        {activeTab === Section.COOKIES && renderBlocks(t.legal.cookiesTitle, t.legal.cookies)}
      </div>
    </div>
  );
};

export default LegalSection;
