import { Bot, FileText, MessageSquareText, Send, Users } from 'lucide-react';
import { useState } from 'react';
import MemberList from './MemberList.jsx';
import EmptyIllustration from '../common/EmptyIllustration.jsx';

const suggestions = [
  'Summarize the key decisions so far',
  'What should we read before the next meeting?',
  'Find the main themes in our shared documents',
];

function WorkspaceContextPanel({ tab, onTabChange, members = [], documents = [], onAskAi, aiLoading }) {
  const [question, setQuestion] = useState('');

  const submitQuestion = (event) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || aiLoading) return;
    onAskAi(trimmed);
    setQuestion('');
  };

  return (
    <section className="dashboard-shell flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Workspace context</p>
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-subtle text-secondaryText" aria-hidden="true">
          {tab === 'members' ? <Users className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </span>
      </div>
      <div role="group" aria-label="Workspace context" className="grid grid-cols-2 border-b border-border p-1.5">
        <button type="button" aria-pressed={tab === 'assistant'} onClick={() => onTabChange('assistant')} className={`flex min-h-9 items-center justify-center gap-2 rounded-md text-xs font-medium transition-colors ${tab === 'assistant' ? 'bg-surface-subtle text-primaryText' : 'text-secondaryText hover:text-primaryText'}`}>
          <Bot className="h-3.5 w-3.5" aria-hidden="true" /> Assistant
        </button>
        <button type="button" aria-pressed={tab === 'members'} onClick={() => onTabChange('members')} className={`flex min-h-9 items-center justify-center gap-2 rounded-md text-xs font-medium transition-colors ${tab === 'members' ? 'bg-surface-subtle text-primaryText' : 'text-secondaryText hover:text-primaryText'}`}>
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Members
          <span className="text-[10px] text-secondaryText">{members.length}</span>
        </button>
      </div>

      {tab === 'members' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <p className="section-label mb-3">PEOPLE IN THIS SPACE</p>
          {members.length ? <MemberList members={members} /> : <p className="text-sm text-secondaryText">No members to show yet.</p>}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
          <EmptyIllustration kind="assistant" className="h-24 w-full" />
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-subtle text-accent">
            <Bot className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="section-label mt-4">COLLIX ASSISTANT</p>
          <h2 className="mt-1 font-serif text-xl font-medium tracking-[-0.025em]">A thoughtful research partner.</h2>
          <p className="mt-2 text-sm leading-6 text-secondaryText">Ask about the conversation or the documents shared in this workspace. Answers and source references appear in the conversation.</p>

          <div className="mt-5 border-y border-border py-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-primaryText"><FileText className="h-3.5 w-3.5 text-secondaryText" aria-hidden="true" /> Shared library <span className="ml-auto text-secondaryText">{documents.length}</span></div>
            <p className="text-xs leading-5 text-secondaryText">{documents.length ? 'Questions are grounded in the documents available to this workspace.' : 'Add a document to give answers shared context.'}</p>
          </div>

          <div className="mt-4 space-y-2">
            <p className="section-label">TRY ASKING</p>
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" onClick={() => onAskAi(suggestion)} disabled={aiLoading} className="group flex w-full items-start gap-2.5 rounded-md border border-border bg-surface px-3 py-2.5 text-left text-xs leading-5 text-primaryText transition-colors hover:border-accent/60 hover:bg-surface-subtle disabled:opacity-50">
                <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondaryText group-hover:text-accent" aria-hidden="true" />{suggestion}
              </button>
            ))}
          </div>

          <form onSubmit={submitQuestion} className="mt-auto pt-5">
            <label htmlFor="context-ai-question" className="sr-only">Ask the Collix assistant</label>
            <textarea id="context-ai-question" rows={3} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about this workspace…" className="brutal-input resize-y" />
            <button type="submit" disabled={!question.trim() || aiLoading} className="brutal-button mt-2 w-full justify-center">
              {aiLoading ? 'Thinking…' : <><span>Ask assistant</span><Send className="h-4 w-4" aria-hidden="true" /></>}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

export default WorkspaceContextPanel;
