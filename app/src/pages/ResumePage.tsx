import LogoBlock from '../components/LogoBlock';
import ThemeToggle from '../components/ThemeToggle';
import Footer from '../components/Footer';
import { useSeo } from '../lib/seo';
import HeaderWave from '@/components/HeaderWave';

export default function ResumePage() {
  useSeo({
    title: 'Resume',
    description: 'Mohamed Juma — software engineer. Resume, experience, and selected work.',
    path: '/resume',
    type: 'profile',
  });

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[680px] mx-auto px-6 md:px-10 pt-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <LogoBlock />
          <h1 className="font-mono text-[22px] text-[var(--foreground)]">
            <span className="text-[var(--muted-foreground)]">$ </span>resume
          </h1>
          <ThemeToggle />
          <HeaderWave/>
        </div>

        {/* Name and Title */}
        <div className="mb-10">
          <h2 className="font-mono text-[28px] font-medium text-[var(--foreground)]">Mohamed Juma</h2>
          <p className="text-[13px] text-slate-600 mt-1">Software Engineer</p>
          <p className="font-mono text-[11px] text-slate-500 mt-2">
            Nairobi, KE &middot;{' '}
            <a href="https://github.com/modd3" className="text-red-500 hover:underline">github</a>
            {' '}&middot;{' '}
            <a href="#" className="text-red-500 hover:underline">linkedin</a>
            {' '}&middot;{' '}
            <a href="#" className="text-red-500 hover:underline">modd3@cheatsheet.wiki</a>
          </p>
        </div>

        {/* Experience */}
        <section className="mb-10">
          <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-4">
            <span className="text-[var(--muted-foreground)] mr-1">&gt;</span> Experience
          </h3>

          <div className="space-y-6">
            <div>
              <div className="flex items-baseline justify-between">
                <h4 className="font-mono text-[13px] font-medium text-[var(--foreground)]">Security Engineer</h4>
                <span className="font-mono text-[11px] text-slate-500">2023 — Present</span>
              </div>
              <p className="text-[13px] text-slate-600 mb-2">TechCorp Inc.</p>
              <ul className="space-y-1.5 text-[13px] text-slate-600 leading-relaxed">
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Lead red team exercises against production infrastructure, identifying critical vulnerabilities before adversaries
                </li>
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Developed automated detection rules reducing mean-time-to-detect by 40%
                </li>
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Built internal security tooling using Rust and Python for scalable infrastructure scanning
                </li>
              </ul>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <h4 className="font-mono text-[13px] font-medium text-[var(--foreground)]">Full-Stack Developer</h4>
                <span className="font-mono text-[11px] text-slate-500">2020 — 2023</span>
              </div>
              <p className="text-[13px] text-slate-600 mb-2">The Trak Project</p>
              <ul className="space-y-1.5 text-[13px] text-slate-600 leading-relaxed">
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Architected and built the core platform serving 100K+ daily active users
                </li>
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Implemented CI/CD pipelines reducing deployment time from hours to minutes
                </li>
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Mentored junior developers and established code review standards
                </li>
              </ul>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <h4 className="font-mono text-[13px] font-medium text-[var(--foreground)]">Junior Developer</h4>
                <span className="font-mono text-[11px] text-slate-500">2018 — 2020</span>
              </div>
              <p className="text-[13px] text-slate-600 mb-2">DigitalAgency Co.</p>
              <ul className="space-y-1.5 text-[13px] text-slate-600 leading-relaxed">
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Built responsive web applications for enterprise clients using React and Node.js
                </li>
                <li className="flex gap-2">
                  <span className="text-slate-400 flex-shrink-0">—</span>
                  Collaborated with design teams to implement pixel-perfect UIs
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Skills */}
        <section className="mb-10">
          <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-4">
            <span className="text-[var(--muted-foreground)] mr-1">&gt;</span> Skills
          </h3>

          <div className="space-y-3">
            <div>
              <span className="font-mono text-[11px] text-slate-500 mb-2 block">Languages</span>
              <div className="flex flex-wrap gap-2">
                {['TypeScript', 'Python', 'Rust', 'Go', 'Bash'].map((s) => (
                  <span key={s} className="font-mono text-[11px] px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-mono text-[11px] text-slate-500 mb-2 block">Frontend</span>
              <div className="flex flex-wrap gap-2">
                {['React', 'Next.js', 'Tailwind CSS', 'Node.js'].map((s) => (
                  <span key={s} className="font-mono text-[11px] px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-mono text-[11px] text-slate-500 mb-2 block">Security</span>
              <div className="flex flex-wrap gap-2">
                {['Penetration Testing', 'Reverse Engineering', 'Malware Analysis', 'Incident Response', 'Threat Hunting'].map((s) => (
                  <span key={s} className="font-mono text-[11px] px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-mono text-[11px] text-slate-500 mb-2 block">Tools</span>
              <div className="flex flex-wrap gap-2">
                {['Docker', 'Kubernetes', 'AWS', 'Ghidra', 'Burp Suite', 'Wireshark'].map((s) => (
                  <span key={s} className="font-mono text-[11px] px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Education */}
        <section className="mb-10">
          <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-4">
            <span className="text-[var(--muted-foreground)] mr-1">&gt;</span> Education
          </h3>

          <div>
            <div className="flex items-baseline justify-between">
              <h4 className="font-mono text-[13px] font-medium text-[var(--foreground)]">B.S. Computer Science</h4>
              <span className="font-mono text-[11px] text-slate-500">2014 — 2018</span>
            </div>
            <p className="text-[13px] text-slate-600">University of Technology</p>
          </div>
        </section>
      </div>
      <Footer />
    </div>
  );
}
