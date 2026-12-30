import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { siteConfig } from './config/site';

const faqItem = z.strictObject({
  question: z.string().min(10).max(200),
  answer: z.string().min(20).max(600),
});
const benchmarkRow = z.strictObject({
  level: z.string().min(1).max(40),
  label: z.string().min(2).max(60),
  percentile: z.string().min(1).max(30),
  interpretation: z.string().min(5).max(160),
});
const base = {
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  locale: z.enum(siteConfig.locales),
  title: z.string().min(40).max(65),
  description: z.string().min(120).max(160),
  updatedAt: z.iso.date(),
};

// Astro's default ID uses the frontmatter slug alone. Keep both translations.
function localizedFiles(collection: 'puzzles' | 'guides') {
  return glob({
    base: `./src/content/${collection}`,
    pattern: '**/*.mdx',
    generateId: ({ entry }) => entry.replace(/\.mdx$/, ''),
  });
}

const puzzles = defineCollection({
  loader: localizedFiles('puzzles'),
  schema: z.strictObject({
    ...base,
    hub: z.enum(['puzzles', 'crosswords', 'kids', 'memory', 'daily']),
    summary: z.string().min(10).max(100).optional(),
    shortName: z.string().min(3).max(40),
    h1: z.string().min(8).max(75),
    tldr: z.string().min(40).max(320),
    category: z.enum(['word', 'crossword', 'sudoku', 'trivia', 'cipher', 'memory']),
    badges: z
      .array(
        z.enum(['daily', 'no-time-limit', 'senior-friendly', 'kid-friendly', 'audio-cue', 'printable']),
      )
      .min(1),
    estimatedMinutes: z.number().int().min(1).max(60),
    difficultyLabel: z.string().trim().min(2).max(40),
    howToSteps: z.array(z.string().min(10).max(220)).min(3).max(6),
    shortcuts: z
      .array(z.strictObject({ key: z.string().trim().min(1), action: z.string().trim().min(1) }))
      .min(1),
    strategyTips: z.string().min(40).max(800),
    benchmarks: z.array(benchmarkRow).min(4).optional(),
    faqs: z.array(faqItem).min(4).max(6),
    relatedSlugs: z
      .array(base.slug)
      .min(2)
      .refine((list) => new Set(list).size === list.length),
    order: z.number().int(),
  }),
});

const guides = defineCollection({
  loader: localizedFiles('guides'),
  schema: z.strictObject({
    ...base,
    h1: z.string().min(10).max(85),
    tldr: z.string().min(50).max(700),
    readingTimeMin: z.number().int().min(2).max(20),
    embeddedPracticeId: z.enum(['major-system-lab', 'memory-palace-lab', 'chunking-demo-lab']),
    relatedGameSlugs: z.array(z.string()).min(2),
    faqs: z.array(faqItem).min(4).max(5),
  }),
});

export const collections = { puzzles, guides };
