'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AuthContext } from '@/context/AuthContext';

const PIPELINE_STEPS = [
  {
    icon: Clock,
    label: 'Cron / Webhook Trigger',
    detail: '0 9 * * 1-5 · Deterministic dispatch',
    status: 'Scheduled',
  },
  {
    icon: Cpu,
    label: 'Autonomous Agent Runner',
    detail: 'Multi-step reasoning with fenced attempts',
    status: 'Running',
  },
  {
    icon: Wrench,
    label: 'Composable Tool Registry',
    detail: 'HTTP, RAG, Memory & custom scripts',
    status: 'Verified',
  },
  {
    icon: ShieldCheck,
    label: 'Observability & Replay',
    detail: 'Step-level logs, metrics & failure recovery',
    status: '100% Traced',
  },
];

export function LandingHero() {
  const auth = useContext(AuthContext);
  const isAuthenticated = Boolean(auth?.token);

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-border/60 py-20 sm:py-28 lg:py-32"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_55%)] opacity-[0.07]"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="flex flex-col items-start gap-6"
        >
          <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-xs font-medium">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Deterministic AI Workflow Engine
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Automate complex AI workflows with total control
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Build, schedule, and observe multi-step AI agent pipelines. Combine visual workflow
            orchestration, cron triggers, RAG document chat, and persistent memory in one
            production-ready platform.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={isAuthenticated ? '/dashboard' : '/register'}>
                {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="lg">
              <a
                href="https://vmdeshpande.github.io/ai-automation-platform-website/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <BookOpen className="size-4" aria-hidden="true" />
                Documentation
              </a>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" aria-hidden="true" />
              Explicit over magic
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" aria-hidden="true" />
              Built-in cron &amp; replay
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" aria-hidden="true" />
              Open-source self-hostable
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="rounded-2xl border border-border bg-card/90 p-5 shadow-lg backdrop-blur-xs sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Live Execution Pipeline
              </p>
              <p className="text-sm font-semibold text-foreground">
                daily-research-digest.workflow
              </p>
            </div>
            <Badge variant="outline" className="text-xs">
              Deterministic
            </Badge>
          </div>

          <div className="space-y-3">
            {PIPELINE_STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.label}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/80 p-3.5 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {index + 1}. {step.label}
                      </p>
                      <p className="text-xs text-muted-foreground">{step.detail}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                    {step.status}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
