'use client';

import { useState, useContext } from 'react';
import Link from 'next/link';
import { Activity, ArrowRight, Check, Code2, Lock, Layers, Terminal, Zap } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AuthContext } from '@/context/AuthContext';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Design Your Workflow',
    description:
      'Use the visual builder or JSON editor to chain LLM prompts, condition branches, RAG lookups, and tool calls.',
  },
  {
    step: '02',
    title: 'Schedule or Trigger',
    description:
      'Run workflows on demand from the dashboard, via REST APIs, or automatically using cron schedules.',
  },
  {
    step: '03',
    title: 'Monitor & Replay',
    description:
      'Inspect step-by-step execution timelines, export logs, track token usage, and rerun from any failed step.',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Zap,
    title: 'Deterministic Execution',
    description:
      'Explicit state transitions and step limits ensure workflows never spiral into hidden loops.',
  },
  {
    icon: Lock,
    title: 'Secure by Default',
    description:
      'Environment-isolated secrets, JWT authentication, and scoped tool execution keep your stack safe.',
  },
  {
    icon: Layers,
    title: 'Composable Architecture',
    description:
      'Independent backend, worker, and Next.js frontend services ready for local dev or Docker deployment.',
  },
];

const SHOWCASE_TABS = [
  {
    id: 'workflow',
    label: 'Workflow Graph',
    icon: Code2,
    title: 'Visual + JSON Workflow Definition',
    description:
      'Every node maps cleanly to a deterministic backend handler with explicit inputs, outputs, and error handling.',
    snippet: `{
  "name": "pr-triage-agent",
  "steps": [
    { "id": "fetch", "type": "http", "url": "https://api.github.com/..." },
    { "id": "classify", "type": "llm", "model": "gpt-4o-mini" },
    { "id": "route", "type": "condition", "expr": "steps.classify.urgent" }
  ]
}`,
  },
  {
    id: 'scheduler',
    label: 'Cron Scheduler',
    icon: Terminal,
    title: 'Automated Recurring Runs',
    description:
      'Register cron expressions that enqueue isolated worker tasks and clean up automatically when updated or removed.',
    snippet: `Schedule: "0 */4 * * *" (Every 4 hours)
Target:   pr-triage-agent
Queue:    default-worker-pool
Status:   Active · Next run in 02h 14m`,
  },
  {
    id: 'observability',
    label: 'Observability',
    icon: Activity,
    title: 'Live Execution & Token Telemetry',
    description:
      'Track per-step durations, inspect raw JSON payloads, and replay failed branches without starting from scratch.',
    snippet: `[14:02:11] step=fetch      status=completed  duration=182ms
[14:02:12] step=classify   status=completed  tokens=412
[14:02:12] step=route      status=completed  branch=true`,
  },
];

const FAQS = [
  {
    question: 'How does AI Agent Automation differ from standard chat wrappers?',
    answer:
      'Instead of single-turn prompts, it models automations as deterministic multi-step workflows with explicit conditions, tool calls, persistent memory, and full execution logs.',
  },
  {
    question: 'Can I self-host the entire platform?',
    answer:
      'Yes. The repository includes separate backend, worker, and frontend services along with Docker Compose configurations for self-hosting with MongoDB.',
  },
  {
    question: 'What happens if a workflow step fails mid-run?',
    answer:
      'Every step result is persisted. You can inspect the exact failure reason in Task Details and rerun the workflow directly from the failed step.',
  },
  {
    question: 'Does it support dark mode and multiple themes?',
    answer:
      'Yes. Both the landing page and the authenticated workspace support Light, Dark, and Midnight themes via next-themes.',
  },
];

export function LandingSections() {
  const [activeTab, setActiveTab] = useState(SHOWCASE_TABS[0].id);
  const auth = useContext(AuthContext);
  const isAuthenticated = Boolean(auth?.token);
  const currentTab = SHOWCASE_TABS.find((tab) => tab.id === activeTab) ?? SHOWCASE_TABS[0];

  return (
    <>
      <section id="how-it-works" className="border-t border-border/60 bg-muted/30 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              From idea to scheduled automation in three steps
            </h2>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} className="border-border/70 bg-background">
                <CardHeader>
                  <span className="text-xs font-bold tracking-widest text-primary">
                    STEP {item.step}
                  </span>
                  <CardTitle className="mt-1 text-xl">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-border/60 bg-background/80 p-5"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="showcase" className="border-t border-border/60 py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Platform Showcase
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Built for clarity at every layer
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Platform capabilities"
            className="mt-10 flex flex-wrap justify-center gap-2"
          >
            {SHOWCASE_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = tab.id === activeTab;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  variant={selected ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {tab.label}
                </Button>
              );
            })}
          </div>

          <Card className="mt-6 overflow-hidden border-border/70">
            <CardHeader>
              <CardTitle className="text-lg">{currentTab.title}</CardTitle>
              <p className="text-sm text-muted-foreground">{currentTab.description}</p>
            </CardHeader>
            <CardContent>
              <pre className="overflow-x-auto rounded-lg border border-border/60 bg-muted/60 p-4 font-mono text-xs leading-relaxed text-foreground sm:text-sm">
                <code>{currentTab.snippet}</code>
              </pre>
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="faq" className="border-t border-border/60 bg-muted/30 py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">FAQ</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently asked questions
            </h2>
          </div>

          <Accordion type="single" collapsible className="mt-10">
            {FAQS.map((faq, index) => (
              <AccordionItem key={faq.question} value={`faq-${index}`}>
                <AccordionTrigger className="text-base font-medium">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <section className="border-t border-border/60 py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border border-border bg-card p-8 text-center shadow-sm sm:flex-row sm:p-10 sm:text-left">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ready to orchestrate your first workflow?
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
                Jump into the dashboard to build visual pipelines, configure cron schedules, and
                monitor live agent runs.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground sm:justify-start">
                <span className="flex items-center gap-1">
                  <Check className="size-3.5 text-emerald-500" aria-hidden="true" />
                  MIT Licensed
                </span>
                <span className="flex items-center gap-1">
                  <Check className="size-3.5 text-emerald-500" aria-hidden="true" />
                  Docker Ready
                </span>
              </div>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <Link href={isAuthenticated ? '/dashboard' : '/register'}>
                {isAuthenticated ? 'Go to Dashboard' : 'Start Building'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/60 bg-background py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>AI Automation Platform · Built for deterministic agent workflows.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/dashboard" className="transition-colors hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/workflows" className="transition-colors hover:text-foreground">
              Workflows
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <a
              href="https://vmdeshpande.github.io/ai-automation-platform-website/"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              Docs
            </a>
            <a
              href="https://github.com/vmDeshpande/ai-agent-automation"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
