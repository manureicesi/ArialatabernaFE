import React, { useEffect, useState } from 'react';
import { backendApi, SiteFileInfo } from '../services/backendApi';
import { ProjectProposal } from '../types';
import { useI18n } from '../i18n/LanguageContext';

interface ProjectSectionProps {
  onSubmit: (proposal: ProjectProposal) => void;
}

const ProjectSection: React.FC<ProjectSectionProps> = ({ onSubmit }) => {
  const { t } = useI18n();
  const [rider, setRider] = useState<SiteFileInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    backendApi
      .getSiteFiles()
      .then((files) => {
        if (!cancelled) setRider(files.find((f) => f.key === 'rider-tecnico') ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    title: '',
    discipline: '',
    description: '',
    bio: '',
    socials: '',
    termsAccepted: false
  });
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, termsAccepted: e.target.checked }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.termsAccepted) return;

    let fileBase64: string | undefined = undefined;
    if (file) {
      fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      }).catch(() => undefined);
    }
    
    const newProposal: ProjectProposal = {
        id: Date.now().toString(),
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        title: formData.title,
        discipline: formData.discipline,
        description: formData.description,
        bio: formData.bio,
        socials: formData.socials,
        hasFile: !!file,
        fileBase64,
        createdAt: new Date().toISOString().split('T')[0],
        status: 'new'
    };

    onSubmit(newProposal);
    setIsSubmitted(true);
    
    // Reset after delay
    setTimeout(() => {
        setIsSubmitted(false);
        setFormData({
            name: '', email: '', phone: '', title: '', discipline: '',
            description: '', bio: '', socials: '', termsAccepted: false
        });
        setFile(null);
    }, 4000);
  };

  return (
    <div className="max-w-4xl mx-auto text-black">
        <div className="text-center mb-16 relative">
            <h2 className="text-4xl md:text-5xl font-bold mb-4 uppercase">{t.projects.title}</h2>
            <div className="w-24 h-1 bg-[#4a5d23] mx-auto mb-6"></div>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">
                {t.projects.intro}
            </p>
        </div>

        {rider && (
          <div className="mb-12 flex flex-col items-center gap-4 rounded-sm border border-gray-200 bg-white p-6 text-center shadow-sm sm:flex-row sm:text-left" data-testid="rider-box">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4a5d23]/10 text-[#4a5d23]">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M5 20h14a2 2 0 002-2V8l-6-6H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold uppercase tracking-widest">{t.projects.riderTitle}</h3>
              <p className="mt-1 text-sm text-gray-600">{t.projects.riderHint}</p>
            </div>
            <a
              href={rider.url}
              download={rider.filename}
              className="shrink-0 rounded-sm bg-[#4a5d23] px-6 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#3a4a1b]"
              data-testid="rider-download"
            >
              {t.projects.riderDownload} · {rider.contentType === 'application/pdf' ? 'PDF' : rider.contentType === 'image/png' ? 'PNG' : 'JPG'} · {rider.sizeBytes >= 1048576 ? (rider.sizeBytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(rider.sizeBytes / 1024)) + ' KB'}
            </a>
          </div>
        )}

        {!isSubmitted ? (
            <form onSubmit={handleSubmit} className="bg-white p-8 md:p-12 rounded-sm border border-gray-200 space-y-8 shadow-2xl">
                {/* Personal Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.name}</label>
                        <input type="text" name="name" required value={formData.name} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>
                    <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.email}</label>
                        <input type="email" name="email" required value={formData.email} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>
                    <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.phone}</label>
                        <input type="tel" name="phone" required value={formData.phone} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>
                    <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.socials}</label>
                        <input type="text" name="socials" value={formData.socials} onChange={handleChange} placeholder={t.projects.socialsPlaceholder} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>
                </div>

                {/* Project Details */}
                <div className="border-t border-gray-200 pt-8">
                    <h3 className="text-xl font-bold mb-6 text-[#4a5d23] uppercase">{t.projects.detailsTitle}</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                         <div className="md:col-span-2">
                            <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.projectTitle}</label>
                            <input type="text" name="title" required value={formData.title} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.discipline}</label>
                            <select name="discipline" required value={formData.discipline} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors">
                                <option value="">{t.projects.disciplineChoose}</option>
                                <option value="musica">{t.projects.disciplines.musica}</option>
                                <option value="arte">{t.projects.disciplines.arte}</option>
                                <option value="literatura">{t.projects.disciplines.literatura}</option>
                                <option value="gastronomia">{t.projects.disciplines.gastronomia}</option>
                                <option value="outros">{t.projects.disciplines.outros}</option>
                            </select>
                        </div>
                    </div>

                    <div className="mb-6">
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.description}</label>
                        <textarea name="description" required rows={6} value={formData.description} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>

                    <div className="mb-6">
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.bio}</label>
                        <textarea name="bio" required rows={4} value={formData.bio} onChange={handleChange} className="w-full bg-white border border-gray-200 text-black p-3 focus:border-[#4a5d23] focus:outline-none transition-colors" />
                    </div>

                    <div className="mb-6">
                        <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">{t.projects.portfolio}</label>
                        <div className="relative">
                            <input 
                                type="file" 
                                accept=".pdf"
                                onChange={handleFileChange}
                                className="block w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-none file:border-0 file:text-xs file:font-semibold file:uppercase file:bg-[#4a5d23] file:text-white hover:file:bg-[#3a4a1b] bg-white border border-gray-200"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3 border-t border-gray-200 pt-6">
                    <input 
                        type="checkbox" 
                        id="terms" 
                        checked={formData.termsAccepted} 
                        onChange={handleCheckboxChange}
                        className="w-5 h-5 accent-[#4a5d23] bg-white border-gray-300"
                    />
                    <label htmlFor="terms" className="text-sm text-gray-600">
                        {t.projects.termsBefore} <a href="#" className="underline hover:text-black">{t.projects.termsLink}</a> {t.projects.termsAfter}
                    </label>
                </div>

                <button 
                    type="submit" 
                    disabled={!formData.termsAccepted}
                    className={`w-full py-4 uppercase tracking-[0.2em] font-bold transition-all duration-300 mt-4 ${
                        formData.termsAccepted 
                        ? 'bg-[#4a5d23] hover:bg-[#3a4a1b] text-white' 
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                >
                    {t.projects.submit}
                </button>
                <p className="text-xs text-gray-500 mt-4">{t.projects.required}</p>
            </form>
        ) : (
             <div className="bg-white p-12 md:p-24 rounded-sm border border-gray-200 text-center animate-in fade-in duration-700 shadow-2xl">
                 <div className="inline-block p-4 rounded-full border-2 border-[#4a5d23] mb-6">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-[#4a5d23]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                    </svg>
                 </div>
                <h3 className="text-3xl font-bold mb-4">{t.projects.sentTitle}</h3>
                <p className="text-gray-600 max-w-md mx-auto">
                    {t.projects.sentText}
                </p>
            </div>
        )}
    </div>
  );
};

export default ProjectSection;