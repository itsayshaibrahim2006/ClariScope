import { Link } from 'react-router-dom';
import { Send, ListChecks, Tags, Search, ArrowUpNarrowWide, FileText } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';

const STEPS = [
  { name: 'Analyse', text: 'You submit the client\'s project requirements.', icon: Send },
  { name: 'Extract', text: 'Important requirements are pulled out of the text.', icon: ListChecks },
  { name: 'Classify', text: 'Each is marked confirmed, unclear or missing.', icon: Tags },
  { name: 'Detect', text: 'Vague terms, conflicts and changes are flagged.', icon: Search },
  { name: 'Prioritise', text: 'Clarification questions are ranked by impact.', icon: ArrowUpNarrowWide },
  { name: 'Brief', text: 'A structured project brief is generated.', icon: FileText },
];

export default function HowItWorks() {
  return (
    <>
      <PageHeader title="How It Works" description="Six stages take you from an unclear request to a brief you can build from." />
      <ol className="relative space-y-4 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-0.5 before:bg-sky-200 sm:space-y-0 sm:before:hidden sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {STEPS.map(({ name, text, icon: Icon }, i) => (
          <li key={name} className="card relative flex gap-4 p-5">
            <span className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${i % 2 ? 'bg-blush-100 text-blush-600' : 'bg-sky-100 text-sky-600'}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold">{i + 1}. {name}</h2>
              <p className="mt-1 text-sm text-navy-500">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <Link to="/new" className="btn-primary">Analyse Requirements</Link>
      </div>
    </>
  );
}
