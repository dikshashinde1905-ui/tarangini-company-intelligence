import type { CompanyStory } from '../types/company';
import type { Filing } from '../types/filings';

/** Filings with repeat copies removed, in filing-date order. */
export function distinctFilings(story: CompanyStory): Filing[] {
  const repeats = new Set(
    story.duplicateGroups
      .filter((g) => g.kind === 'same-content')
      .flatMap((g) => g.filings.slice(1).map((f) => f.sourceIndex)),
  );
  return story.filings
    .filter((f) => !repeats.has(f.sourceIndex))
    .sort(
      // Undated filings go last; ties keep the order of the source file.
      (a, b) =>
        (a.filed.iso ?? '9999').localeCompare(b.filed.iso ?? '9999') ||
        a.sourceIndex - b.sourceIndex,
    );
}

type ByForm<F, K> = F extends { form: infer G } ? (K extends G ? F : never) : never;

export const ofForm = <K extends Filing['form']>(filings: Filing[], form: K) =>
  filings.filter((f): f is ByForm<Filing, K> => f.form === form);
