import {
  HELP_ANSWERS,
  type HelpAnswer,
  type HelpAudience,
  type HelpTopicId,
} from "./content";

// TRACE-218 (provisional): local, deterministic Help Center search. It reads only the maintained
// questions, tags and answers in ./content; nothing is sent anywhere and nothing is recorded.

export type HelpAudienceFilter = "all" | HelpAudience;

export type HelpScope = {
  query?: string;
  topic?: HelpTopicId | null;
  audience?: HelpAudienceFilter;
};

const STOPWORDS = new Set([
  "how", "does", "do", "i", "can", "what", "is", "the", "a", "an", "my", "to", "with", "and",
  "are", "for", "where", "of", "in",
]);

const TITLE_WEIGHT = 12;
const TAG_WEIGHT = 8;
const ANSWER_WEIGHT = 2;
const TITLE_PHRASE_BONUS = 30;
// A term of this length or more also matches the start of a longer word ("resched" finds
// "reschedule"); shorter terms must match a whole word.
const PREFIX_MIN_LENGTH = 4;

export function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** The words a query is searched by: stopwords dropped unless nothing else is left. */
export function searchTerms(query: string): string[] {
  const words = tokenize(query);
  const terms = words.filter((word) => !STOPWORDS.has(word));
  return terms.length > 0 ? terms : words;
}

function matches(words: readonly string[], term: string): boolean {
  return words.some(
    (word) => word === term || (term.length >= PREFIX_MIN_LENGTH && word.startsWith(term)),
  );
}

const INDEX = HELP_ANSWERS.map((answer, order) => ({
  answer,
  order,
  title: tokenize(answer.question),
  tags: tokenize(answer.tags.join(" ")),
  body: tokenize(answer.answer),
  titleText: answer.question.toLowerCase(),
}));

/**
 * The answers for a scope, in display order. Without a query that is the original order. With
 * one, every term must match the title, a tag or the answer text; a title match outranks a tag
 * match, which outranks an answer match, and ties keep the original order.
 */
export function findAnswers({ query = "", topic = null, audience = "all" }: HelpScope = {}): HelpAnswer[] {
  const inScope = INDEX.filter(
    ({ answer }) =>
      (topic === null || answer.topic === topic) &&
      (audience === "all" || answer.audiences.includes(audience)),
  );

  const phrase = query.trim().toLowerCase();
  const terms = searchTerms(query);
  if (!phrase) return inScope.map(({ answer }) => answer);
  // A query of punctuation only has nothing to match.
  if (terms.length === 0) return [];

  return inScope
    .map((entry) => {
      let score = 0;
      for (const term of terms) {
        const weight = matches(entry.title, term)
          ? TITLE_WEIGHT
          : matches(entry.tags, term)
            ? TAG_WEIGHT
            : matches(entry.body, term)
              ? ANSWER_WEIGHT
              : 0;
        if (weight === 0) return { entry, score: 0 };
        score += weight;
      }
      if (entry.titleText.includes(phrase)) score += TITLE_PHRASE_BONUS;
      return { entry, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.entry.order - right.entry.order)
    .map(({ entry }) => entry.answer);
}
