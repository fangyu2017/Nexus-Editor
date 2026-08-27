/**
 * fzf-style fuzzy matching with backtracking.
 *
 * A query matches a text when its characters appear in order as a
 * subsequence (case-insensitive by default). Rather than a greedy scan,
 * we run a small dynamic program over every possible alignment and score
 * each one, then backtrack from the best-scoring endpoint to recover the
 * matched character positions. This is what makes the matcher prefer
 * "consecutive + word-boundary" hits over scattered ones — the property
 * the roadmap calls out as "needs backtracking".
 */

export interface FuzzyMatchResult {
  /** The original candidate text that was matched. */
  text: string;
  /** Match score — higher is better. */
  score: number;
  /** 0-based indices of the matched characters in `text`, in query order. */
  positions: number[];
}

export interface FuzzyOptions {
  /** Match case-sensitively. Defaults to false. */
  caseSensitive?: boolean;
}

const SCORE_MATCH = 16;
const BONUS_CONSECUTIVE = 8;
const BONUS_WORD_START = 8;
const BONUS_STRING_START = 8;
const PENALTY_GAP = 1;

function isAlnum(code: number): boolean {
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) // a-z
  );
}

function isUpper(code: number): boolean {
  return code >= 65 && code <= 90;
}

function isLower(code: number): boolean {
  return code >= 97 && code <= 122;
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

/**
 * True when the character at `index` begins a new word: it follows a
 * non-alphanumeric separator, a lower→upper camelCase transition, or a
 * letter↔digit transition. `text` must be the ORIGINAL (un-folded) string
 * so camelCase detection sees the real casing.
 */
function isWordStart(text: string, index: number): boolean {
  if (index <= 0) return false;
  const prev = text.charCodeAt(index - 1);
  const curr = text.charCodeAt(index);

  if (!isAlnum(prev)) return true;
  if (isLower(prev) && isUpper(curr)) return true;
  if (isDigit(prev) !== isDigit(curr)) return true;
  return false;
}

/** Bonus for matching the character at `index` (uses original casing). */
function boundaryBonus(text: string, index: number): number {
  if (index === 0) return BONUS_STRING_START;
  if (isWordStart(text, index)) return BONUS_WORD_START;
  return 0;
}

/**
 * Match `query` against `text` as a fuzzy subsequence and return the best
 * alignment with its score and matched positions, or `null` when the query
 * is not a subsequence of the text.
 *
 * An empty query matches every text (score 0, no positions).
 */
export function fuzzyMatch(
  query: string,
  text: string,
  options: FuzzyOptions = {}
): FuzzyMatchResult | null {
  const foldedQuery = options.caseSensitive ? query : query.toLowerCase();
  const foldedText = options.caseSensitive ? text : text.toLowerCase();
  const m = foldedQuery.length;
  const n = foldedText.length;

  if (m === 0) {
    return { text, score: 0, positions: [] };
  }
  if (m > n) {
    return null;
  }

  // dp[i][j] = best score for matching query[0..i] with text[j] as the last
  // matched character. parent[i][j] records the previous matched index for
  // backtracking. -Infinity marks "no match".
  const dp: number[][] = Array.from({ length: m }, () => new Array(n).fill(-Infinity));
  const parent: number[][] = Array.from({ length: m }, () => new Array(n).fill(-1));

  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (foldedQuery.charCodeAt(i) !== foldedText.charCodeAt(j)) continue;

      const bonus = boundaryBonus(text, j);
      if (i === 0) {
        // Leading gap is penalized one point per skipped character so the
        // matcher favors matches nearer the start, all else equal.
        dp[i][j] = SCORE_MATCH + bonus - j * PENALTY_GAP;
        continue;
      }

      let best = -Infinity;
      let bestParent = -1;
      for (let k = 0; k < j; k++) {
        const previous = dp[i - 1][k];
        if (previous === -Infinity) continue;

        const gap = j - k - 1;
        const consecutive = gap === 0 ? BONUS_CONSECUTIVE : 0;
        const score = previous + SCORE_MATCH + bonus + consecutive - gap * PENALTY_GAP;
        if (score > best) {
          best = score;
          bestParent = k;
        }
      }
      dp[i][j] = best;
      parent[i][j] = bestParent;
    }
  }

  // Best endpoint across all positions for the final query character.
  let bestJ = -1;
  let bestScore = -Infinity;
  for (let j = 0; j < n; j++) {
    if (dp[m - 1][j] > bestScore) {
      bestScore = dp[m - 1][j];
      bestJ = j;
    }
  }
  if (bestJ === -1 || bestScore === -Infinity) {
    return null;
  }

  // Backtrack from the best endpoint to recover matched positions.
  const positions = new Array<number>(m);
  let cursor = bestJ;
  for (let i = m - 1; i >= 0; i--) {
    positions[i] = cursor;
    cursor = parent[i][cursor];
  }

  return { text, score: bestScore, positions };
}

/**
 * Rank `candidates` by how well they fuzzy-match `query`, dropping the
 * candidates that do not match. Results are sorted by score (descending),
 * then by shorter text, then lexicographically for a stable, deterministic
 * order. An empty query returns every candidate with score 0.
 */
export function fuzzyFilter(
  query: string,
  candidates: readonly string[],
  options: FuzzyOptions = {}
): FuzzyMatchResult[] {
  const results: FuzzyMatchResult[] = [];
  for (const candidate of candidates) {
    const match = fuzzyMatch(query, candidate, options);
    if (match) {
      results.push(match);
    }
  }

  results.sort(
    (a, b) =>
      b.score - a.score ||
      a.text.length - b.text.length ||
      a.text.localeCompare(b.text)
  );
  return results;
}
