import type { BusinessStory } from '../types/business';
import { buildStory } from './buildStory';
import { buildJourney } from './companyStory';
import { buildFinancialSummary } from './financialSummary';
import { buildInsights } from './insights';
import { buildTimeline } from './timeline';

/** Phase 1 output plus summary, timeline, journey and insights. */
export function buildBusinessStory(text: string): BusinessStory {
  const story = buildStory(text);
  const financialSummary = buildFinancialSummary(story);
  return {
    ...story,
    financialSummary,
    timeline: buildTimeline(story),
    journey: buildJourney(story, financialSummary),
    insights: buildInsights(story, financialSummary),
  };
}
