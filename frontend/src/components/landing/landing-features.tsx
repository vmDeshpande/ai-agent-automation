'use client';

import { motion } from 'framer-motion';
import { Bot, CalendarClock, Database, FileSearch, GitBranch, Wrench } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const FEATURES = [
  {
    icon: Bot,
    title: 'Autonomous Agent Runner',
    description:
      'Execute multi-step AI tasks with isolated worker queues, automatic stale-task recovery, and deterministic state transitions.',
  },
  {
    icon: GitBranch,
    title: 'Workflow Automation',
    description:
      'Design branching DAG pipelines visually or via JSON with conditional routing, variables, and step-level failure reruns.',
  },
  {
    icon: CalendarClock,
    title: 'Cron Scheduler',
    description:
      'Trigger recurring agent workflows on exact cron expressions with real-time schedule syncing and execution tracking.',
  },
  {
    icon: FileSearch,
    title: 'Document Chat (RAG)',
    description:
      'Ingest documents, index embeddings, and query grounded context directly inside your agent steps or interactive chat.',
  },
  {
    icon: Database,
    title: 'Persistent Memory',
    description:
      'Store and retrieve structured long-term context across runs so agents maintain continuity without bloated prompts.',
  },
  {
    icon: Wrench,
    title: 'Tool Registry & Observability',
    description:
      'Compose reusable tools with strict validation, live execution logs, token usage analytics, and step-by-step replay.',
  },
];

export function LandingFeatures() {
  return (
    <section id="features" className="py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Core Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything needed to run reliable AI agents
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Modular building blocks engineered for predictability, visibility, and fast iteration
            from prototype to production.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: index * 0.05 }}
                whileHover={{ y: -4 }}
              >
                <Card className="h-full border-border/70 transition-colors hover:border-primary/40 hover:shadow-md">
                  <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
